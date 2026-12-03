/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CloudFog,
  CloudRain,
  DoorClosed,
  DoorOpen,
  Hand,
  Moon,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { ControlDock } from './components/ControlDock';
import { StoreModal } from './components/StoreModal';
import { PetrolBunkSceneController } from './scene/PetrolBunkScene';
import {
  computeDayNightState,
  createInitialStationState,
  getOutpostHealthScore,
} from './sim/stationSim';
import type {
  AssetLoaderSnapshot,
  AtmosphereSettings,
  CameraPresetId,
  GamePhase,
  ProjectedLabel,
  RefuelMode,
  StaffRole,
  StationState,
  StoreCategory,
  WeatherMode,
  ZoneId,
} from './sim/types';
import { ZONES } from './sim/zones';

const INITIAL_ATMOSPHERE: AtmosphereSettings = {
  sunElevation: 0.72,
  fogIntensity: 1.0,
  heatShimmer: true,
  signFlicker: true,
  dayNightCycle: true,
  qualityTier: 'auto',
};

const INITIAL_LOADER: AssetLoaderSnapshot = {
  zoneId: 'mile44',
  isLoading: false,
  progress: 1,
  currentAssetLabel: 'NH-44 · KM 44 Ready',
  loadedCount: 7,
  totalCount: 7,
  memoryUsedMb: 42,
  memoryBudgetMb: 64,
  evictedCount: 0,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<PetrolBunkSceneController | null>(null);

  const initialPhase: GamePhase =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1'
      ? 'playing'
      : 'title';

  const [station, setStation] = useState<StationState>(() =>
    createInitialStationState('mile44', { gamePhase: initialPhase }),
  );
  const [titleMode, setTitleMode] = useState<RefuelMode>('auto');
  const [atmosphere, setAtmosphere] = useState<AtmosphereSettings>(INITIAL_ATMOSPHERE);
  const [loader, setLoader] = useState<AssetLoaderSnapshot>(INITIAL_LOADER);
  const [projectedLabels, setProjectedLabels] = useState<ProjectedLabel[]>([]);
  const [expandedLabelId, setExpandedLabelId] = useState<string | null>(null);
  const [storeOpen, setStoreOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [muted, setMuted] = useState(true);

  const storeOpenRef = useRef(storeOpen);
  storeOpenRef.current = storeOpen;

  // Mount Three.js scene once in an isolated ref container
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const controller = new PetrolBunkSceneController(
      mountEl,
      INITIAL_ATMOSPHERE,
      {
        onStationUpdate: (nextState) => {
          setStation(nextState);
        },
        onLoaderUpdate: (nextSnap) => {
          setLoader(nextSnap);
        },
        onProjectedLabels: (labels) => {
          setProjectedLabels(labels);
        },
        onOpenStore: () => {
          setStoreOpen(true);
        },
        onFpsUpdate: () => {
          // Silent — avoid debug telemetry in UI
        },
      },
      initialPhase,
    );
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, [initialPhase]);

  // Sync key live state attributes onto document.body for testability
  useEffect(() => {
    const dn = computeDayNightState(station.timeOfDay);
    document.body.dataset.state = station.gamePhase;
    document.body.dataset.mode = station.refuelMode;
    document.body.dataset.insideStore = station.player.insideStore ? 'true' : 'false';
    document.body.dataset.zone = station.activeZone;
    document.body.dataset.cash = String(Math.round(station.cash));
    document.body.dataset.playerFuel = String(Math.round(station.playerFuel));
    document.body.dataset.vehiclesServed = String(station.vehiclesServed);
    document.body.dataset.storeSales = String(station.storeSales);
    document.body.dataset.storeOpen = storeOpen ? 'true' : 'false';
    document.body.dataset.outpostHealth = String(getOutpostHealthScore(station));
    document.body.dataset.timeOfDay = dn.clockText;
    document.body.dataset.dayPhase = dn.phaseLabel;
    document.body.dataset.weather = station.weather;
    document.body.dataset.tankerPhase = station.tanker.phase;
    document.body.dataset.facilitiesRevenue = String(Math.round(station.facilitiesRevenue));
    const waitingCount = station.vehicles.filter((v) => v.phase === 'waiting').length;
    document.body.dataset.waitingVehicles = String(waitingCount);
  }, [station, storeOpen]);

  // Collapse expanded popup if its target leaves or store modal opens
  useEffect(() => {
    if (storeOpen) {
      setExpandedLabelId(null);
      return;
    }
    if (expandedLabelId && !projectedLabels.some((l) => l.id === expandedLabelId)) {
      setExpandedLabelId(null);
    }
  }, [projectedLabels, expandedLabelId, storeOpen]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();

      if (key === 'escape') {
        if (storeOpenRef.current) {
          setStoreOpen(false);
        } else if (station.gamePhase === 'playing' || station.gamePhase === 'paused') {
          controllerRef.current?.togglePause();
        }
        return;
      }

      if (station.gamePhase !== 'playing') return;

      if (key === 'p') {
        controllerRef.current?.togglePause();
      } else if (key === 'e' && !storeOpenRef.current) {
        controllerRef.current?.triggerInteract();
      } else if (key === 'tab') {
        e.preventDefault();
        controllerRef.current?.toggleEnterStore();
      } else if (key === 'h') {
        setDockCollapsed((prev) => !prev);
      } else if (key === 'm') {
        const nextMuted = controllerRef.current?.toggleMute() ?? true;
        setMuted(nextMuted);
      } else if (key === 'n') {
        controllerRef.current?.toggleDayNight();
      } else if (key === 'r') {
        controllerRef.current?.setCameraPreset('follow');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [station.gamePhase]);

  const handleStartShift = useCallback(() => {
    controllerRef.current?.startGame(titleMode);
  }, [titleMode]);

  const handleSetRefuelMode = useCallback((mode: RefuelMode) => {
    controllerRef.current?.setRefuelMode(mode);
  }, []);

  const handleToggleEnterStore = useCallback(() => {
    controllerRef.current?.toggleEnterStore();
  }, []);

  const handleAtmosphereChange = useCallback((next: AtmosphereSettings) => {
    setAtmosphere(next);
    controllerRef.current?.updateAtmosphere(next);
  }, []);

  const handleCameraPreset = useCallback((preset: CameraPresetId) => {
    controllerRef.current?.setCameraPreset(preset);
  }, []);

  const handleSwitchZone = useCallback((zoneId: ZoneId) => {
    void controllerRef.current?.switchZone(zoneId);
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = controllerRef.current?.toggleMute() ?? true;
    setMuted(nextMuted);
  }, []);

  const handleLabelClick = useCallback((label: ProjectedLabel) => {
    if (!label.actionKind || !label.actionId) return;
    if (label.actionKind === 'customer') {
      controllerRef.current?.triggerServeCustomer(label.actionId);
    } else if (label.actionKind === 'shelf') {
      controllerRef.current?.triggerPickupShelf(label.actionId as StoreCategory);
    } else if (label.actionKind === 'bay') {
      controllerRef.current?.triggerRefuelBay(Number(label.actionId));
    }
    setExpandedLabelId(null);
  }, []);

  const handleSetTimeOfDay = useCallback((hour: number) => {
    controllerRef.current?.setTimeOfDay(hour);
  }, []);

  const handleToggleDayNightCycle = useCallback(() => {
    const nextEnabled = !station.dayNightCycle;
    setAtmosphere((prev) => ({ ...prev, dayNightCycle: nextEnabled }));
    controllerRef.current?.setDayNightCycle(nextEnabled);
  }, [station.dayNightCycle]);

  const handleToggleDayNight = useCallback(() => {
    controllerRef.current?.toggleDayNight();
  }, []);

  const handleSetWeather = useCallback((weather: WeatherMode) => {
    controllerRef.current?.setWeather(weather);
  }, []);

  const handleCycleWeather = useCallback(() => {
    const order: WeatherMode[] = ['clear', 'rain', 'dust', 'fog'];
    const idx = order.indexOf(station.weather);
    const next = order[(idx + 1) % order.length];
    controllerRef.current?.setWeather(next);
  }, [station.weather]);

  const handleHireStaff = useCallback((role: StaffRole) => {
    controllerRef.current?.triggerHireStaff(role);
  }, []);

  const handleTriggerCarWash = useCallback(() => {
    controllerRef.current?.triggerCarWashRun();
  }, []);

  const handleTriggerGarageRepair = useCallback(() => {
    controllerRef.current?.triggerGarageRepairRun();
  }, []);

  const activeZoneCfg = ZONES[station.activeZone];
  const dayNight = computeDayNightState(station.timeOfDay);
  const isNight = dayNight.nightFactor >= 0.45;
  const totalServed = station.vehiclesServed + station.storeSales;
  const outpostHealth = getOutpostHealthScore(station);
  const waitingCustomersCount = station.customers.filter(
    (c) => c.phase === 'waiting' || c.phase === 'entering',
  ).length;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#120e0b]">
      {/* Isolated full-bleed WebGL canvas mount container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* TITLE SCREEN OVERLAY over live animated 3D petrol bunk */}
      {station.gamePhase === 'title' && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center p-6 bg-[rgba(12,8,6,0.42)]">
          <div className="w-full max-w-md rounded-xl bg-[rgba(20,15,12,0.92)] border border-[#5c412d] p-7 text-center shadow-2xl">
            <div className="text-[11px] font-mono-tabular uppercase tracking-[0.22em] text-[#e69a49]">
              NH-44 · Rural Highway Outpost Watch
            </div>
            <h1 className="mt-2 font-display text-4xl font-bold tracking-wide text-[#f8ead7] leading-none">
              Duskline Petrol Bunk
            </h1>
            <p className="mt-3 text-sm text-[#cbb59d] leading-relaxed">
              Run a full highway travel plaza — 4-bay fuel canopy, Highway Mart, Drive-Through Car
              Wash, EV Solar Plaza, Roadside Diner, Mechanic Garage, and Truck Weighbridge — from
              starry night into crisp daylight and live highway weather.
            </p>

            {/* Starting Refueling Mode Selector */}
            <div className="mt-5 text-left">
              <div className="text-[11px] uppercase tracking-wider text-[#a88e75] mb-2">
                Pump Refueling Mode (switch anytime)
              </div>
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Starting refuel mode">
                <button
                  type="button"
                  aria-pressed={titleMode === 'auto'}
                  onClick={() => setTitleMode('auto')}
                  className={`flex flex-col items-start p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    titleMode === 'auto'
                      ? 'bg-[#2a3b29] border-[#66ab6d] text-[#f3faef]'
                      : 'bg-[#231b15] border-[#423023] text-[#c7b098] hover:border-[#634834]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                    <Zap className="w-3.5 h-3.5 text-[#7ad183]" />
                    Auto Pumps
                  </span>
                  <span className="mt-1 text-[11px] opacity-80">
                    Vehicles refuel automatically while you maintain the outpost.
                  </span>
                </button>
                <button
                  type="button"
                  aria-pressed={titleMode === 'manual'}
                  onClick={() => setTitleMode('manual')}
                  className={`flex flex-col items-start p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    titleMode === 'manual'
                      ? 'bg-[#3d291a] border-[#e68e3e] text-[#fff2e0]'
                      : 'bg-[#231b15] border-[#423023] text-[#c7b098] hover:border-[#634834]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                    <Hand className="w-3.5 h-3.5 text-[#f0a04b]" />
                    Manual (+$8 Tip)
                  </span>
                  <span className="mt-1 text-[11px] opacity-80">
                    Lend a hand at the pumps; unattended drivers self-serve calmly.
                  </span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleStartShift}
              className="mt-6 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#d97730] hover:bg-[#e6843c] text-[#17100b] font-display text-lg font-bold tracking-wide transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Open Outpost
            </button>

            <div className="mt-4 text-[11px] text-[#9e8670]">
              WASD to walk · E to maintain or serve · Tab to enter/exit Highway Mart · Drag to orbit
            </div>
          </div>
        </div>
      )}

      {/* LIVE PLAYING HUD OVERLAY */}
      {station.gamePhase !== 'title' && (
        <div className="fixed inset-0 z-10 pointer-events-none">
          {/* Projected 3D Diegetic World Markers: compact '!' badges by default, expanding into interactive cards on click */}
          {station.gamePhase === 'playing' && !storeOpen && (
            <div className="fixed inset-0 pointer-events-none overflow-hidden">
              {projectedLabels.map((lbl) => {
                const isExpanded = expandedLabelId === lbl.id;
                const clickable = Boolean(lbl.actionKind && lbl.actionId);
                const borderCol =
                  lbl.tone === 'red'
                    ? 'border-[#d95843]'
                    : lbl.tone === 'green'
                      ? 'border-[#66b86e]'
                      : lbl.tone === 'amber'
                        ? 'border-[#e39644]'
                        : 'border-[#7a6452]';
                const badgeBg =
                  lbl.tone === 'red'
                    ? 'bg-[#c94a36] text-[#fff8f0]'
                    : lbl.tone === 'green'
                      ? 'bg-[#4f8c54] text-[#f4fff5]'
                      : lbl.tone === 'amber'
                        ? 'bg-[#e39644] text-[#17100b]'
                        : 'bg-[#3d3026] text-[#f5e7d5]';
                const barCol =
                  lbl.tone === 'red'
                    ? 'bg-[#e35d46]'
                    : lbl.tone === 'green'
                      ? 'bg-[#6dc776]'
                      : lbl.tone === 'amber'
                        ? 'bg-[#eba046]'
                        : 'bg-[#b3987d]';
                const actionLabel =
                  lbl.actionKind === 'customer'
                    ? 'Serve Customer'
                    : lbl.actionKind === 'bay'
                      ? 'Refuel Bay'
                      : lbl.actionKind === 'shelf'
                        ? 'Pick Up'
                        : null;

                if (!isExpanded) {
                  return (
                    <button
                      key={lbl.id}
                      type="button"
                      onClick={() => setExpandedLabelId(lbl.id)}
                      aria-label={`Inspect ${lbl.title}`}
                      title={lbl.title}
                      style={{
                        left: `${Math.round(lbl.x)}px`,
                        top: `${Math.round(lbl.y)}px`,
                        transform: 'translate(-50%, -100%)',
                      }}
                      className={`absolute pointer-events-auto w-7 h-7 rounded-full border-2 ${borderCol} ${badgeBg} flex items-center justify-center text-sm font-extrabold shadow-lg hover:scale-110 transition-transform cursor-pointer`}
                    >
                      !
                    </button>
                  );
                }

                return (
                  <div
                    key={lbl.id}
                    style={{
                      left: `${Math.round(lbl.x)}px`,
                      top: `${Math.round(lbl.y)}px`,
                      transform: 'translate(-50%, -100%)',
                    }}
                    className={`absolute z-20 pointer-events-auto min-w-[200px] max-w-[260px] px-3 py-2 rounded-md bg-[rgba(20,15,12,0.95)] border ${borderCol} text-left shadow-xl`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-semibold text-[#f8ead7] leading-tight">
                        {lbl.title}
                      </div>
                      <button
                        type="button"
                        onClick={() => setExpandedLabelId(null)}
                        aria-label="Collapse popup"
                        className="p-0.5 rounded text-[#bfa58c] hover:text-[#fff3e2] hover:bg-[#33261d] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="text-[11px] text-[#d4bea7] leading-snug mt-1">
                      {lbl.subtitle}
                    </div>
                    {lbl.tone !== 'neutral' && (
                      <div className="mt-1.5 w-full h-1.5 bg-[#33261d] rounded overflow-hidden">
                        <div
                          className={`h-full ${barCol} origin-left`}
                          style={{
                            width: `${Math.round(Math.max(4, Math.min(100, lbl.progress * 100)))}%`,
                          }}
                        />
                      </div>
                    )}
                    {clickable && actionLabel && (
                      <button
                        type="button"
                        onClick={() => handleLabelClick(lbl)}
                        className="mt-2 w-full py-1 px-2.5 rounded bg-[#d97730] hover:bg-[#e6843c] text-[#17100b] text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        {actionLabel}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Top-Left Compact Outpost Condition & Live Day-Night Clock Bar */}
          <div className="absolute top-3.5 left-4 pointer-events-auto">
            <div className="px-3.5 py-2.5 rounded-md bg-[rgba(20,15,12,0.9)] border border-[#4a3526]">
              <div className="flex items-center gap-3">
                <h1 className="font-display text-lg font-bold tracking-wide text-[#f7e8d4] leading-none">
                  Duskline · {activeZoneCfg.highwayMarker}
                </h1>
                <span className="inline-flex items-center gap-1 text-xs font-mono-tabular font-semibold text-[#f3e6d0]">
                  {dayNight.nightFactor > 0.5 ? (
                    <Moon className="w-3.5 h-3.5 text-[#9bb8e8]" />
                  ) : (
                    <Sun className="w-3.5 h-3.5 text-[#ffe899]" />
                  )}
                  {dayNight.clockText} · {dayNight.phaseLabel}
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-mono-tabular font-semibold ${
                    outpostHealth < 60
                      ? 'text-[#f0836a]'
                      : outpostHealth >= 85
                        ? 'text-[#88d490]'
                        : 'text-[#f5b661]'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5" />
                  Outpost {outpostHealth}%
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#cbb49c] font-mono-tabular">
                <span className="text-[#f5b661] font-semibold">${Math.round(station.cash)}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Pumps <strong className="text-[#f7e8d4]">{Math.round(station.maintenance.pumpHealth)}%</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Restrooms <strong className="text-[#f7e8d4]">{Math.round(station.maintenance.restroomHealth)}%</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Served <strong className="text-[#f7e8d4]">{totalServed}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>Fuel {Math.round(station.playerFuel)}L</span>
              </div>
            </div>
          </div>

          {/* Top-Right Compact Primary Action Controls */}
          <div className="absolute top-3.5 right-4 flex items-center gap-1.5 pointer-events-auto">
            {/* One-Click Night / Day Switch */}
            <button
              type="button"
              onClick={handleToggleDayNight}
              aria-label={isNight ? 'Switch to Daytime' : 'Switch to Nighttime'}
              title="Toggle Day / Night (N)"
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isNight
                  ? 'bg-[#1a2438] hover:bg-[#24324d] border-[#4f6d9e] text-[#dce9ff]'
                  : 'bg-[#3b2f1c] hover:bg-[#4d3d24] border-[#c99b44] text-[#fff4d6]'
              }`}
            >
              {isNight ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#ffe484]" />
                  Switch to Day
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[#9bb8e8]" />
                  Switch to Night
                </>
              )}
            </button>

            {/* Quick Weather Cycle Switch */}
            <button
              type="button"
              onClick={handleCycleWeather}
              aria-label={`Weather mode: ${station.weather}. Click to change weather`}
              title="Cycle Weather (Clear / Rain / Dust / Fog)"
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                station.weather === 'rain'
                  ? 'bg-[#192c3b] hover:bg-[#223d52] border-[#4f8ab8] text-[#d6efff]'
                  : station.weather === 'dust'
                    ? 'bg-[#382718] hover:bg-[#4a3420] border-[#b87b42] text-[#fae0c3]'
                    : station.weather === 'fog'
                      ? 'bg-[#272f36] hover:bg-[#343f47] border-[#7b8e9e] text-[#e3ecf2]'
                      : 'bg-[rgba(20,15,12,0.9)] hover:bg-[#31241b] border-[#4f3828] text-[#e6d5c3]'
              }`}
            >
              {station.weather === 'rain' && <CloudRain className="w-3.5 h-3.5 text-[#7cc8f5]" />}
              {station.weather === 'dust' && <Wind className="w-3.5 h-3.5 text-[#e8a866]" />}
              {station.weather === 'fog' && <CloudFog className="w-3.5 h-3.5 text-[#c9d6de]" />}
              {station.weather === 'clear' && <Sun className="w-3.5 h-3.5 text-[#f0c56e]" />}
              {station.weather === 'clear'
                ? 'Clear'
                : station.weather === 'rain'
                  ? 'Rain'
                  : station.weather === 'dust'
                    ? 'Dust'
                    : 'Fog'}
            </button>

            {/* Instant Auto / Manual Refuel Mode Switch */}
            <button
              type="button"
              onClick={() =>
                handleSetRefuelMode(station.refuelMode === 'auto' ? 'manual' : 'auto')
              }
              aria-label={`Switch refueling mode, currently ${station.refuelMode}`}
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                station.refuelMode === 'auto'
                  ? 'bg-[#213322] hover:bg-[#2a422c] border-[#4e8553] text-[#c7f0ca]'
                  : 'bg-[#3b2718] hover:bg-[#4d331f] border-[#c97430] text-[#ffe1bd]'
              }`}
            >
              {station.refuelMode === 'auto' ? (
                <>
                  <Zap className="w-3.5 h-3.5 text-[#7ad183]" />
                  Pumps: Auto
                </>
              ) : (
                <>
                  <Hand className="w-3.5 h-3.5 text-[#f0a04b]" />
                  Pumps: Manual
                </>
              )}
            </button>

            {/* Enter / Exit Physical 3D Store */}
            <button
              type="button"
              onClick={handleToggleEnterStore}
              aria-label={station.player.insideStore ? 'Exit Highway Mart' : 'Enter Highway Mart'}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                station.player.insideStore
                  ? 'bg-[#2a4659] hover:bg-[#35576e] border-[#5b8aa8] text-[#eef7fc]'
                  : 'bg-[#c96a29] hover:bg-[#d87735] border-[#e8914f] text-[#17110c]'
              }`}
            >
              {station.player.insideStore ? (
                <>
                  <DoorClosed className="w-3.5 h-3.5" />
                  Exit Store
                </>
              ) : (
                <>
                  <DoorOpen className="w-3.5 h-3.5" />
                  Enter Store
                </>
              )}
            </button>

            {/* Store Counter & Stockroom Panel */}
            <button
              type="button"
              onClick={() => setStoreOpen(true)}
              aria-label="Open Store Counter and Stockroom"
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md bg-[rgba(20,15,12,0.9)] hover:bg-[#31241b] border border-[#4f3828] text-xs font-semibold text-[#f5e6d3] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#e68a3e]" />
              Counter{waitingCustomersCount > 0 ? ` (${waitingCustomersCount})` : ''}
            </button>

            <button
              type="button"
              onClick={() => controllerRef.current?.togglePause()}
              aria-label={station.gamePhase === 'paused' ? 'Resume Game' : 'Pause Game'}
              title="Pause (P)"
              className="p-2 rounded-md bg-[rgba(20,15,12,0.9)] hover:bg-[#31241b] border border-[#4f3828] text-[#dfd0be] transition-colors cursor-pointer"
            >
              {station.gamePhase === 'paused' ? (
                <Play className="w-4 h-4 text-[#e68a3e]" />
              ) : (
                <Pause className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => handleCameraPreset('follow')}
              aria-label="Reset Camera"
              title="Follow Attendant (R)"
              className="p-2 rounded-md bg-[rgba(20,15,12,0.9)] hover:bg-[#31241b] border border-[#4f3828] text-[#dfd0be] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
              title="Toggle Ambient Audio (M)"
              className="p-2 rounded-md bg-[rgba(20,15,12,0.9)] hover:bg-[#31241b] border border-[#4f3828] text-[#dfd0be] transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#e68a3e]" />}
            </button>
          </div>

          {/* Collapsible Unified Bottom Control Dock */}
          <ControlDock
            station={station}
            atmosphere={atmosphere}
            loader={loader}
            collapsed={dockCollapsed}
            onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
            onSetRefuelMode={handleSetRefuelMode}
            onToggleEnterStore={handleToggleEnterStore}
            onRefuelBay={(bayIdx) => controllerRef.current?.triggerRefuelBay(bayIdx)}
            onRefuelPlayer={() => controllerRef.current?.triggerRefuelPlayer()}
            onSpawnVehicle={() => controllerRef.current?.triggerSpawnVehicle()}
            onCallCustomer={() => controllerRef.current?.triggerCallCustomer()}
            onOrderTanker={() => controllerRef.current?.triggerOrderTanker()}
            onRestockAll={() => controllerRef.current?.triggerRestockAll()}
            onServicePumps={() => controllerRef.current?.triggerServicePumps()}
            onServiceSign={() => controllerRef.current?.triggerServiceSign()}
            onCleanForecourt={() => controllerRef.current?.triggerCleanForecourt()}
            onServiceRestroom={() => controllerRef.current?.triggerServiceRestroom()}
            onSetTimeOfDay={handleSetTimeOfDay}
            onToggleDayNightCycle={handleToggleDayNightCycle}
            onSetWeather={handleSetWeather}
            onHireStaff={handleHireStaff}
            onTriggerCarWash={handleTriggerCarWash}
            onTriggerGarageRepair={handleTriggerGarageRepair}
            onOpenStore={() => setStoreOpen(true)}
            onTriggerInteract={() => controllerRef.current?.triggerInteract()}
            onCameraPreset={handleCameraPreset}
            onAtmosphereChange={handleAtmosphereChange}
            onSwitchZone={handleSwitchZone}
          />
        </div>
      )}

      {/* PAUSE OVERLAY */}
      {station.gamePhase === 'paused' && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[rgba(10,7,5,0.72)]"
          role="dialog"
          aria-modal="true"
          aria-label="Outpost Paused"
        >
          <div className="w-full max-w-sm rounded-xl bg-[#1b1511] border border-[#543d2c] p-6 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-bold text-[#f8ead7]">Outpost Paused</h2>
            <p className="mt-1.5 text-xs text-[#bfa58c]">
              Switch pump automation or resume watching over the highway outpost.
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => controllerRef.current?.togglePause()}
                className="w-full py-2.5 rounded-lg bg-[#d97730] hover:bg-[#e6843c] text-[#17100b] font-semibold text-sm cursor-pointer"
              >
                Resume Watch
              </button>
              <button
                type="button"
                onClick={() =>
                  handleSetRefuelMode(station.refuelMode === 'auto' ? 'manual' : 'auto')
                }
                className="w-full py-2 rounded-lg bg-[#2a2019] hover:bg-[#382b22] border border-[#4e3828] text-[#f0dec8] text-xs font-medium cursor-pointer"
              >
                Refuel Mode: {station.refuelMode === 'auto' ? 'Auto (Switch to Manual)' : 'Manual (Switch to Auto)'}
              </button>
              <button
                type="button"
                onClick={() => controllerRef.current?.restartShift(false)}
                className="w-full py-2 rounded-lg bg-[#241b15] hover:bg-[#33261d] border border-[#3d2d22] text-[#cbb49c] text-xs font-medium cursor-pointer"
              >
                Reset Outpost
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / GAME OVER SHIFT SUMMARY OVERLAY */}
      {(station.gamePhase === 'victory' || station.gamePhase === 'gameover') &&
        station.endSnapshot && (
          <div
            className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[rgba(10,7,5,0.78)]"
            role="dialog"
            aria-modal="true"
            aria-label={station.gamePhase === 'victory' ? 'Shift Complete' : 'Shift Over'}
          >
            <div className="w-full max-w-md rounded-xl bg-[#1b1511] border border-[#5c412d] p-6 text-center shadow-2xl">
              <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#2e2219] border border-[#614530] mb-3">
                <Trophy
                  className={`w-5 h-5 ${
                    station.gamePhase === 'victory' ? 'text-[#f5b661]' : 'text-[#d9614a]'
                  }`}
                />
              </div>
              <h2 className="font-display text-3xl font-bold text-[#f8ead7]">
                {station.gamePhase === 'victory'
                  ? `Shift ${station.endSnapshot.shiftNumber} Complete!`
                  : `Shift ${station.endSnapshot.shiftNumber} Over`}
              </h2>
              <p className="mt-2 text-xs text-[#cbb59d]">{station.endSnapshot.reason}</p>

              <div className="mt-5 grid grid-cols-2 gap-2.5 text-left font-mono-tabular">
                <div className="p-3 rounded-lg bg-[#241c16] border border-[#3c2c20]">
                  <div className="text-[11px] text-[#9e8670]">Cash Earned</div>
                  <div className="text-lg font-bold text-[#f5b661]">
                    ${station.endSnapshot.cashEarned}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#241c16] border border-[#3c2c20]">
                  <div className="text-[11px] text-[#9e8670]">Best Shift Cash</div>
                  <div className="text-lg font-bold text-[#f4e8d8]">
                    ${station.endSnapshot.bestCash}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#241c16] border border-[#3c2c20]">
                  <div className="text-[11px] text-[#9e8670]">Vehicles Fueled</div>
                  <div className="text-base font-semibold text-[#e6d5c3]">
                    {station.endSnapshot.vehiclesServed}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#241c16] border border-[#3c2c20]">
                  <div className="text-[11px] text-[#9e8670]">Store Sales</div>
                  <div className="text-base font-semibold text-[#e6d5c3]">
                    {station.endSnapshot.storeSales}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-2.5">
                {station.gamePhase === 'victory' ? (
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.restartShift(true)}
                    className="flex-1 py-2.5 rounded-lg bg-[#d97730] hover:bg-[#e6843c] text-[#17100b] font-display text-base font-bold cursor-pointer"
                  >
                    Start Shift {station.endSnapshot.shiftNumber + 1}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.restartShift(false)}
                    className="flex-1 py-2.5 rounded-lg bg-[#d97730] hover:bg-[#e6843c] text-[#17100b] font-display text-base font-bold cursor-pointer"
                  >
                    Retry Shift {station.endSnapshot.shiftNumber}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

      {/* Highway Mart Counter & Stockroom Modal */}
      <StoreModal
        isOpen={storeOpen}
        station={station}
        onClose={() => setStoreOpen(false)}
        onServeCustomer={(customerId) => controllerRef.current?.triggerServeCustomer(customerId)}
        onPickupShelfItem={(cat, itemId) => controllerRef.current?.triggerPickupShelf(cat, itemId)}
        onRestockItem={(id) => controllerRef.current?.triggerRestockStoreItem(id)}
        onRestockAll={() => controllerRef.current?.triggerRestockAll()}
      />
    </div>
  );
}
