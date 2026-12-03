import { useState } from 'react';
import {
  Building2,
  Camera,
  Car,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudFog,
  CloudRain,
  DoorClosed,
  DoorOpen,
  Droplets,
  Fuel,
  HardDrive,
  Lightbulb,
  Moon,
  Package,
  RefreshCw,
  Scale,
  ShoppingBag,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Truck,
  UserPlus,
  Users,
  Wind,
  Wrench,
  Zap,
  Hand,
} from 'lucide-react';
import { computeDayNightState } from '../sim/stationSim';
import type {
  AssetLoaderSnapshot,
  AtmosphereSettings,
  CameraPresetId,
  QualityTier,
  RefuelMode,
  StaffRole,
  StationState,
  WeatherMode,
  ZoneId,
} from '../sim/types';
import { ZONE_LIST } from '../sim/zones';

type DockTab = 'upkeep' | 'station' | 'facilities' | 'camera' | 'atmosphere' | 'zones';

interface ControlDockProps {
  station: StationState;
  atmosphere: AtmosphereSettings;
  loader: AssetLoaderSnapshot;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSetRefuelMode: (mode: RefuelMode) => void;
  onToggleEnterStore: () => void;
  onRefuelBay: (bayIndex: number) => void;
  onRefuelPlayer: () => void;
  onSpawnVehicle: () => void;
  onCallCustomer: () => void;
  onOrderTanker: () => void;
  onRestockAll: () => void;
  onServicePumps: () => void;
  onServiceSign: () => void;
  onCleanForecourt: () => void;
  onServiceRestroom: () => void;
  onSetTimeOfDay: (hour: number) => void;
  onToggleDayNightCycle: () => void;
  onSetWeather: (weather: WeatherMode) => void;
  onHireStaff: (role: StaffRole) => void;
  onTriggerCarWash: () => void;
  onTriggerGarageRepair: () => void;
  onOpenStore: () => void;
  onTriggerInteract: () => void;
  onCameraPreset: (preset: CameraPresetId) => void;
  onAtmosphereChange: (next: AtmosphereSettings) => void;
  onSwitchZone: (zoneId: ZoneId) => void;
}

const CAMERA_LABELS: ReadonlyArray<{ id: CameraPresetId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'follow', label: 'Attendant Follow' },
  { id: 'pumps', label: 'Pump Island' },
  { id: 'store', label: 'Inside Store' },
  { id: 'carwash', label: 'Car Wash' },
  { id: 'ev', label: 'EV Solar Plaza' },
  { id: 'diner', label: 'Diner Deck' },
  { id: 'garage', label: 'Mechanic Garage' },
  { id: 'weighbridge', label: 'Weighbridge' },
  { id: 'restroom', label: 'Restrooms' },
  { id: 'sign', label: 'Pylon Sign' },
  { id: 'highway', label: 'Highway Low' },
];

const WEATHER_OPTIONS: ReadonlyArray<{ id: WeatherMode; label: string }> = [
  { id: 'clear', label: 'Clear' },
  { id: 'rain', label: 'Rain' },
  { id: 'dust', label: 'Dust' },
  { id: 'fog', label: 'Fog' },
];

const TIME_PRESETS: ReadonlyArray<{ label: string; hour: number; icon: 'dawn' | 'noon' | 'sunset' | 'night' }> = [
  { label: 'Dawn', hour: 6.2, icon: 'dawn' },
  { label: 'Noon', hour: 12.5, icon: 'noon' },
  { label: 'Sunset', hour: 18.0, icon: 'sunset' },
  { label: 'Night', hour: 22.8, icon: 'night' },
];

const QUALITY_TIERS: ReadonlyArray<{ id: QualityTier; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'high', label: 'High' },
];

export function ControlDock({
  station,
  atmosphere,
  loader,
  collapsed,
  onToggleCollapse,
  onSetRefuelMode,
  onToggleEnterStore,
  onRefuelBay,
  onRefuelPlayer,
  onSpawnVehicle,
  onCallCustomer,
  onOrderTanker,
  onRestockAll,
  onServicePumps,
  onServiceSign,
  onCleanForecourt,
  onServiceRestroom,
  onSetTimeOfDay,
  onToggleDayNightCycle,
  onSetWeather,
  onHireStaff,
  onTriggerCarWash,
  onTriggerGarageRepair,
  onOpenStore,
  onTriggerInteract,
  onCameraPreset,
  onAtmosphereChange,
  onSwitchZone,
}: ControlDockProps) {
  const [activeTab, setActiveTab] = useState<DockTab>('upkeep');
  const dayNight = computeDayNightState(station.timeOfDay);

  const bayVehicles = [0, 1, 2, 3].map((idx) =>
    station.vehicles.find(
      (v) => v.bayIndex === idx && (v.phase === 'waiting' || v.phase === 'refueling'),
    ),
  );
  const waitingCustomersCount = station.customers.filter(
    (c) => c.phase === 'waiting' || c.phase === 'entering',
  ).length;
  const totalStock = station.storeItems.reduce((sum, item) => sum + item.stock, 0);
  const totalMaxStock = station.storeItems.reduce((sum, item) => sum + item.maxStock, 0);
  const stockPct = totalMaxStock > 0 ? Math.round((totalStock / totalMaxStock) * 100) : 100;

  return (
    <div
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none"
      style={{ width: 'min(1040px, 96vw)' }}
    >
      {/* Carried item & contextual [E] interact action stacked cleanly above notices */}
      {station.gamePhase === 'playing' &&
        (station.player.carriedItemName || station.player.nearbyPrompt) && (
          <div className="mb-1.5 flex flex-wrap items-center justify-center gap-2 pointer-events-auto">
            {station.player.carriedItemName && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#2d2118] border border-[#c97c34] text-xs font-semibold text-[#ffe0b3] shadow-lg whitespace-nowrap">
                <Package className="w-3.5 h-3.5 text-[#f0a04b]" />
                Holding: {station.player.carriedItemName}
              </div>
            )}
            {station.player.nearbyPrompt && (
              <button
                type="button"
                onClick={onTriggerInteract}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md bg-[#d97730] hover:bg-[#e6843c] text-[#17100b] text-xs font-bold shadow-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="px-1.5 py-0.5 rounded bg-[rgba(20,14,10,0.25)] font-mono-tabular text-[10px]">
                  E
                </span>
                <span>{station.player.nearbyPrompt.label}</span>
              </button>
            )}
          </div>
        )}

      {/* Non-blocking contextual notice or streaming indicator above dock */}
      {(loader.isLoading || station.activeNotice) && (
        <div className="mb-1.5 px-3.5 py-1.5 rounded bg-[rgba(22,17,13,0.92)] border border-[#523b2a] text-xs text-[#f0dec8] flex items-center gap-3 pointer-events-auto">
          {loader.isLoading ? (
            <>
              <span className="font-medium text-[#f5b661] whitespace-nowrap">
                Streaming: {loader.currentAssetLabel}
              </span>
              <div className="w-24 h-1.5 bg-[#33261d] rounded overflow-hidden">
                <div
                  className="h-full bg-[#e3863b] transition-transform duration-150 origin-left"
                  style={{ transform: `scaleX(${Math.max(0.05, loader.progress)})` }}
                />
              </div>
              <span className="font-mono-tabular text-[#bfa58c]">
                {Math.round(loader.progress * 100)}%
              </span>
            </>
          ) : (
            <span>{station.activeNotice}</span>
          )}
        </div>
      )}

      {/* Collapse / Expand Handle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        className="mb-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-md bg-[rgba(24,18,14,0.92)] border border-b-0 border-[#4d3728] text-[11px] font-medium text-[#d4bea7] hover:text-[#fff1de] transition-colors pointer-events-auto cursor-pointer whitespace-nowrap"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            Show Controls
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" />
            Hide Controls
          </>
        )}
      </button>

      {/* Main Collapsible Bottom Dock */}
      {!collapsed && (
        <div className="w-full rounded-lg bg-[rgba(20,15,12,0.94)] border border-[#4e3828] shadow-2xl pointer-events-auto overflow-hidden">
          {/* Tab bar */}
          <div className="flex items-center justify-between gap-3 px-3 py-1.5 border-b border-[#33251c] bg-[rgba(28,21,16,0.95)]">
            <div className="flex items-center gap-1 min-w-0 overflow-x-auto" role="tablist" aria-label="Control sections">
              {(
                [
                  { id: 'upkeep', label: 'Upkeep', icon: Wrench },
                  { id: 'station', label: 'Pumps', icon: Fuel },
                  { id: 'facilities', label: 'Facilities & Staff', icon: Building2 },
                  { id: 'camera', label: 'Camera', icon: Camera },
                  { id: 'atmosphere', label: 'Atmosphere', icon: Sun },
                  { id: 'zones', label: 'Zones', icon: HardDrive },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#c96a29] text-[#16100c] font-semibold'
                        : 'text-[#cab39b] hover:bg-[#2c2119] hover:text-[#f6e8d5]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="hidden lg:flex items-center gap-2 text-[11px] text-[#a68c74] font-mono-tabular whitespace-nowrap shrink-0">
              <span>P {Math.round(station.petrolReserve)}L</span>
              <span aria-hidden="true">·</span>
              <span>D {Math.round(station.dieselReserve)}L</span>
              <span aria-hidden="true">·</span>
              <span>Stock {stockPct}%</span>
              <span aria-hidden="true">·</span>
              <span className={waitingCustomersCount > 0 ? 'text-[#f5b661] font-semibold' : ''}>
                Mart {waitingCustomersCount}
              </span>
            </div>
          </div>

          {/* Tab content */}
          <div className="px-3.5 py-2.5">
            {activeTab === 'upkeep' && (
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  {/* Fuel Pumps Condition + Service */}
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-[#18120e] border border-[#3c2c20]">
                    <Wrench className="w-3.5 h-3.5 text-[#e69a49] shrink-0" />
                    <div className="text-xs font-mono-tabular">
                      <span className="text-[#bfa58c]">Pumps </span>
                      <span
                        className={
                          station.maintenance.pumpHealth < 65
                            ? 'text-[#f0836a] font-semibold'
                            : 'text-[#f5e7d5] font-semibold'
                        }
                      >
                        {Math.round(station.maintenance.pumpHealth)}%
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={station.maintenance.pumpHealth >= 99 || station.cash < 12}
                      onClick={onServicePumps}
                      aria-label="Service Fuel Pumps"
                      className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        station.maintenance.pumpHealth < 99 && station.cash >= 12
                          ? 'bg-[#c96a29] hover:bg-[#da7935] text-[#17110c] cursor-pointer'
                          : 'bg-[#2a2019] text-[#7a6655] cursor-not-allowed'
                      }`}
                    >
                      Service ($12)
                    </button>
                  </div>

                  {/* Sign & Electrical Condition + Ballast Repair */}
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-[#18120e] border border-[#3c2c20]">
                    <Lightbulb className="w-3.5 h-3.5 text-[#f0b44c] shrink-0" />
                    <div className="text-xs font-mono-tabular">
                      <span className="text-[#bfa58c]">Sign </span>
                      <span
                        className={
                          station.maintenance.signHealth < 65
                            ? 'text-[#f0836a] font-semibold'
                            : 'text-[#f5e7d5] font-semibold'
                        }
                      >
                        {Math.round(station.maintenance.signHealth)}%
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={station.maintenance.signHealth >= 99 || station.cash < 10}
                      onClick={onServiceSign}
                      aria-label="Fix Pylon Sign Ballast"
                      className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        station.maintenance.signHealth < 99 && station.cash >= 10
                          ? 'bg-[#c96a29] hover:bg-[#da7935] text-[#17110c] cursor-pointer'
                          : 'bg-[#2a2019] text-[#7a6655] cursor-not-allowed'
                      }`}
                    >
                      Fix Ballast ($10)
                    </button>
                  </div>

                  {/* Forecourt Cleanliness + Free Sweep */}
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-[#18120e] border border-[#3c2c20]">
                    <Sparkles className="w-3.5 h-3.5 text-[#88c990] shrink-0" />
                    <div className="text-xs font-mono-tabular">
                      <span className="text-[#bfa58c]">Apron </span>
                      <span
                        className={
                          station.maintenance.cleanliness < 65
                            ? 'text-[#f0836a] font-semibold'
                            : 'text-[#f5e7d5] font-semibold'
                        }
                      >
                        {Math.round(station.maintenance.cleanliness)}%
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={station.maintenance.cleanliness >= 99}
                      onClick={onCleanForecourt}
                      aria-label="Sweep Forecourt"
                      className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        station.maintenance.cleanliness < 99
                          ? 'bg-[#4f8c54] hover:bg-[#5ea164] text-[#0f170f] cursor-pointer'
                          : 'bg-[#2a2019] text-[#7a6655] cursor-not-allowed'
                      }`}
                    >
                      Sweep
                    </button>
                  </div>

                  {/* Outdoor Restrooms Cleanliness + Service */}
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-[#18120e] border border-[#3c2c20]">
                    <Droplets className="w-3.5 h-3.5 text-[#75b8db] shrink-0" />
                    <div className="text-xs font-mono-tabular">
                      <span className="text-[#bfa58c]">Restrooms </span>
                      <span
                        className={
                          station.maintenance.restroomHealth < 65
                            ? 'text-[#f0836a] font-semibold'
                            : 'text-[#f5e7d5] font-semibold'
                        }
                      >
                        {Math.round(station.maintenance.restroomHealth)}%
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={station.maintenance.restroomHealth >= 99 || station.cash < 5}
                      onClick={onServiceRestroom}
                      aria-label="Clean Outdoor Restrooms"
                      className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        station.maintenance.restroomHealth < 99 && station.cash >= 5
                          ? 'bg-[#3e7b9e] hover:bg-[#4e8fb5] text-[#f2f8fc] cursor-pointer'
                          : 'bg-[#2a2019] text-[#7a6655] cursor-not-allowed'
                      }`}
                    >
                      Clean ($5)
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={station.cash < 18}
                    onClick={onRestockAll}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      station.cash >= 18
                        ? 'bg-[#281f18] hover:bg-[#382b21] border-[#4a3628] text-[#dfd0be] cursor-pointer'
                        : 'bg-[#1e1712] border-[#33261d] text-[#665548] cursor-not-allowed'
                    }`}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Restock Shelves ($18)
                  </button>
                  <button
                    type="button"
                    disabled={station.cash < 45}
                    onClick={onOrderTanker}
                    className={`px-2.5 py-1.5 rounded text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      station.cash >= 45
                        ? 'bg-[#281f18] hover:bg-[#382b21] border-[#4a3628] text-[#dfd0be] cursor-pointer'
                        : 'bg-[#1e1712] border-[#33261d] text-[#665548] cursor-not-allowed'
                    }`}
                  >
                    Tanker ($45)
                  </button>
                  <button
                    type="button"
                    onClick={onToggleEnterStore}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      station.player.insideStore
                        ? 'bg-[#3b5d73] hover:bg-[#49718a] text-[#f2f7fa]'
                        : 'bg-[#c96a29] hover:bg-[#d87735] text-[#17110c]'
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
                </div>
              </div>
            )}

            {activeTab === 'station' && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {/* Auto / Manual Refueling Mode Toggle */}
                  <div
                    className="inline-flex items-center rounded bg-[#16100c] border border-[#4a3628] p-0.5"
                    role="group"
                    aria-label="Refueling mode"
                  >
                    <button
                      type="button"
                      aria-pressed={station.refuelMode === 'auto'}
                      onClick={() => onSetRefuelMode('auto')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        station.refuelMode === 'auto'
                          ? 'bg-[#4f8c54] text-[#0f170f]'
                          : 'text-[#b59c85] hover:text-[#f4e6d4]'
                      }`}
                    >
                      <Zap className="w-3 h-3" />
                      Auto Refuel
                    </button>
                    <button
                      type="button"
                      aria-pressed={station.refuelMode === 'manual'}
                      onClick={() => onSetRefuelMode('manual')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        station.refuelMode === 'manual'
                          ? 'bg-[#e08236] text-[#17110c]'
                          : 'text-[#b59c85] hover:text-[#f4e6d4]'
                      }`}
                    >
                      <Hand className="w-3 h-3" />
                      Manual (+$8)
                    </button>
                  </div>

                  {/* Bay 1..4 actions */}
                  {bayVehicles.map((bayVeh, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={!bayVeh || bayVeh.phase !== 'waiting'}
                      onClick={() => onRefuelBay(idx)}
                      className={`px-2.5 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        bayVeh && bayVeh.phase === 'waiting'
                          ? 'bg-[#e08236] hover:bg-[#ec9044] text-[#17110c] cursor-pointer'
                          : 'bg-[#2a2019] text-[#8d7662] cursor-not-allowed'
                      }`}
                    >
                      {bayVeh
                        ? bayVeh.phase === 'refueling'
                          ? `Bay ${idx + 1} ${Math.round(bayVeh.fuelDelivered)}/${bayVeh.fuelRequested}L`
                          : `Refuel Bay ${idx + 1} (${bayVeh.fuelRequested}L)`
                        : `Bay ${idx + 1} Clear`}
                    </button>
                  ))}

                  {/* Player Fuel Top-Up */}
                  <button
                    type="button"
                    onClick={onRefuelPlayer}
                    className="px-2.5 py-1.5 rounded text-xs font-medium bg-[#2d221b] hover:bg-[#3d2e24] border border-[#523c2c] text-[#f4e6d4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Fill Player Tank
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onSpawnVehicle}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-medium bg-[#281f18] hover:bg-[#382b21] border border-[#4a3628] text-[#dfd0be] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    Call Vehicle
                  </button>
                  <button
                    type="button"
                    onClick={onCallCustomer}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-medium bg-[#281f18] hover:bg-[#382b21] border border-[#4a3628] text-[#dfd0be] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Customer
                  </button>
                  <button
                    type="button"
                    onClick={onOrderTanker}
                    className="px-2.5 py-1.5 rounded text-xs font-medium bg-[#281f18] hover:bg-[#382b21] border border-[#4a3628] text-[#dfd0be] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Tanker ($45)
                  </button>
                  <button
                    type="button"
                    onClick={onToggleEnterStore}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      station.player.insideStore
                        ? 'bg-[#3b5d73] hover:bg-[#49718a] text-[#f2f7fa]'
                        : 'bg-[#c96a29] hover:bg-[#d87735] text-[#17110c]'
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
                  <button
                    type="button"
                    onClick={onOpenStore}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-medium bg-[#33251b] hover:bg-[#463325] border border-[#614530] text-[#f5e3ce] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 text-[#e68a3e]" />
                    Stock & Counter
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'facilities' && (() => {
              const attendant = station.staff.find((s) => s.role === 'attendant');
              const cleaner = station.staff.find((s) => s.role === 'cleaner');
              const evOccupied = station.evStalls.filter((s) => s.occupied).length;
              const washBusy = station.carWash.phase !== 'idle';
              const garageBusy = station.garage.repairActive;
              const tankerBusy = station.tanker.phase !== 'idle';

              return (
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  {/* Hireable Staff */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-[#18120e] border border-[#3c2c20]">
                      <Users className="w-3.5 h-3.5 text-[#f0a04b] shrink-0" />
                      {attendant?.hired ? (
                        <span className="text-xs text-[#9ce0a4] font-medium whitespace-nowrap">
                          Attendant On Duty · {attendant.taskLabel}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={station.cash < 65}
                          onClick={() => onHireStaff('attendant')}
                          className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                            station.cash >= 65
                              ? 'bg-[#c96a29] hover:bg-[#da7935] text-[#17110c] cursor-pointer'
                              : 'bg-[#2a2019] text-[#7a6655] cursor-not-allowed'
                          }`}
                        >
                          Hire Attendant ($65)
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2 px-2.5 py-1.5 rounded bg-[#18120e] border border-[#3c2c20]">
                      <Sparkles className="w-3.5 h-3.5 text-[#75b8db] shrink-0" />
                      {cleaner?.hired ? (
                        <span className="text-xs text-[#9ce0a4] font-medium whitespace-nowrap">
                          Cleaner On Duty · {cleaner.taskLabel}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={station.cash < 55}
                          onClick={() => onHireStaff('cleaner')}
                          className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                            station.cash >= 55
                              ? 'bg-[#3e7b9e] hover:bg-[#4e8fb5] text-[#f2f8fc] cursor-pointer'
                              : 'bg-[#2a2019] text-[#7a6655] cursor-not-allowed'
                          }`}
                        >
                          Hire Cleaner ($55)
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Interactive Plaza Facilities + Live Telemetry */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={washBusy}
                      onClick={onTriggerCarWash}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-semibold border transition-colors whitespace-nowrap ${
                        washBusy
                          ? 'bg-[#1a2e38] border-[#38657a] text-[#9bd6f0] cursor-default'
                          : 'bg-[#281f18] hover:bg-[#382b21] border-[#4a3628] text-[#dfd0be] cursor-pointer'
                      }`}
                    >
                      <Car className="w-3.5 h-3.5 text-[#6ec9f5]" />
                      {washBusy
                        ? `Car Wash (${station.carWash.phase})`
                        : `Run Car Wash (${station.carWash.washesCompleted})`}
                    </button>

                    <button
                      type="button"
                      disabled={garageBusy}
                      onClick={onTriggerGarageRepair}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-semibold border transition-colors whitespace-nowrap ${
                        garageBusy
                          ? 'bg-[#302418] border-[#78532c] text-[#f5c784] cursor-default'
                          : 'bg-[#281f18] hover:bg-[#382b21] border-[#4a3628] text-[#dfd0be] cursor-pointer'
                      }`}
                    >
                      <Wrench className="w-3.5 h-3.5 text-[#e89d4a]" />
                      {garageBusy
                        ? `Garage ${Math.round(station.garage.repairProgress * 100)}%`
                        : `Start Repair (${station.garage.repairsCompleted})`}
                    </button>

                    <button
                      type="button"
                      disabled={tankerBusy || station.cash < 45}
                      onClick={onOrderTanker}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-semibold border transition-colors whitespace-nowrap ${
                        tankerBusy
                          ? 'bg-[#361e1c] border-[#823f39] text-[#f7b1a8] cursor-default'
                          : station.cash >= 45
                            ? 'bg-[#281f18] hover:bg-[#382b21] border-[#4a3628] text-[#dfd0be] cursor-pointer'
                            : 'bg-[#1e1712] border-[#33261d] text-[#665548] cursor-not-allowed'
                      }`}
                    >
                      <Truck className="w-3.5 h-3.5 text-[#e6735c]" />
                      {tankerBusy ? `Tanker: ${station.tanker.phase}` : 'Dispatch Tanker ($45)'}
                    </button>

                    <div className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded bg-[#18120e] border border-[#3c2c20] text-[11px] font-mono-tabular text-[#d4bea7] whitespace-nowrap">
                      <Zap className="w-3 h-3 text-[#65d996]" />
                      <span>EV {evOccupied}/3</span>
                      <span aria-hidden="true">·</span>
                      <Scale className="w-3 h-3 text-[#f0b44c]" />
                      <span>
                        {station.weighbridge.phase === 'weighing'
                          ? `${station.weighbridge.tonnage.toFixed(1)} T`
                          : `Scale ${station.weighbridge.trucksWeighed}`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#9ce0a4]">+${Math.round(station.facilitiesRevenue)}</span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {activeTab === 'camera' && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {CAMERA_LABELS.map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => onCameraPreset(cam.id)}
                      className="px-3 py-1.5 rounded text-xs font-medium bg-[#2a2019] hover:bg-[#3c2d23] border border-[#4d3829] text-[#f0e0ce] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {cam.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-[#9e8670]">
                  WASD to walk · E to interact · Click shelves, customers, or pumps · Drag to orbit
                </span>
              </div>
            )}

            {activeTab === 'atmosphere' && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3.5">
                  <label className="flex items-center gap-2 text-xs text-[#decab5]">
                    <Clock className="w-3.5 h-3.5 text-[#e69a49]" />
                    <span className="whitespace-nowrap">Time of Day</span>
                    <input
                      type="range"
                      min={0}
                      max={23.9}
                      step={0.1}
                      value={station.timeOfDay}
                      onChange={(e) => onSetTimeOfDay(parseFloat(e.target.value))}
                      aria-label="Time of Day"
                      className="dusk-slider w-28"
                    />
                    <span className="font-mono-tabular text-[11px] text-[#f5e6d3] w-24 whitespace-nowrap">
                      {dayNight.clockText} · {dayNight.phaseLabel}
                    </span>
                  </label>

                  <div className="flex items-center gap-1" role="group" aria-label="Time of day presets">
                    {TIME_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => onSetTimeOfDay(preset.hour)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-[#271e18] hover:bg-[#3a2c22] border border-[#4a3628] text-[#ead8c5] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {preset.icon === 'dawn' && <Sunrise className="w-3 h-3 text-[#f0a862]" />}
                        {preset.icon === 'noon' && <Sun className="w-3 h-3 text-[#fff2b2]" />}
                        {preset.icon === 'sunset' && <Sunset className="w-3 h-3 text-[#e8874b]" />}
                        {preset.icon === 'night' && <Moon className="w-3 h-3 text-[#9bb8e8]" />}
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1" role="group" aria-label="Weather mode">
                    {WEATHER_OPTIONS.map((w) => {
                      const active = station.weather === w.id;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => onSetWeather(w.id)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-[#3e7b9e] border-[#66aad1] text-[#f5fbff] font-semibold'
                              : 'bg-[#271e18] hover:bg-[#3a2c22] border-[#4a3628] text-[#ead8c5]'
                          }`}
                        >
                          {w.id === 'clear' && <Sun className="w-3 h-3 text-[#ffe68a]" />}
                          {w.id === 'rain' && <CloudRain className="w-3 h-3 text-[#7cc8f5]" />}
                          {w.id === 'dust' && <Wind className="w-3 h-3 text-[#e8a866]" />}
                          {w.id === 'fog' && <CloudFog className="w-3 h-3 text-[#c9d6de]" />}
                          {w.label}
                        </button>
                      );
                    })}
                  </div>

                  <label className="flex items-center gap-2 text-xs text-[#decab5]">
                    <span className="whitespace-nowrap">Fog</span>
                    <input
                      type="range"
                      min={0.35}
                      max={1.55}
                      step={0.05}
                      value={atmosphere.fogIntensity}
                      onChange={(e) =>
                        onAtmosphereChange({
                          ...atmosphere,
                          fogIntensity: parseFloat(e.target.value),
                        })
                      }
                      className="dusk-slider w-16"
                    />
                  </label>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-pressed={station.dayNightCycle}
                    onClick={onToggleDayNightCycle}
                    className={`px-2.5 py-1.5 rounded text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                      station.dayNightCycle
                        ? 'bg-[#4f8c54] border-[#6bb571] text-[#0f170f] font-semibold'
                        : 'bg-[#261d17] border-[#453326] text-[#bfa891]'
                    }`}
                  >
                    Dynamic Cycle
                  </button>
                  <button
                    type="button"
                    aria-pressed={atmosphere.heatShimmer}
                    onClick={() =>
                      onAtmosphereChange({
                        ...atmosphere,
                        heatShimmer: !atmosphere.heatShimmer,
                      })
                    }
                    className={`px-2.5 py-1.5 rounded text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                      atmosphere.heatShimmer
                        ? 'bg-[#c96a29] border-[#e08543] text-[#17110c] font-semibold'
                        : 'bg-[#261d17] border-[#453326] text-[#bfa891]'
                    }`}
                  >
                    Heat Shimmer
                  </button>
                  <button
                    type="button"
                    aria-pressed={atmosphere.signFlicker}
                    onClick={() =>
                      onAtmosphereChange({
                        ...atmosphere,
                        signFlicker: !atmosphere.signFlicker,
                      })
                    }
                    className={`px-2.5 py-1.5 rounded text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                      atmosphere.signFlicker
                        ? 'bg-[#c96a29] border-[#e08543] text-[#17110c] font-semibold'
                        : 'bg-[#261d17] border-[#453326] text-[#bfa891]'
                    }`}
                  >
                    Sign Flicker
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'zones' && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {ZONE_LIST.map((zone) => {
                    const active = station.activeZone === zone.id;
                    return (
                      <button
                        key={zone.id}
                        type="button"
                        onClick={() => onSwitchZone(zone.id)}
                        className={`px-3 py-1.5 rounded text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-[#c96a29] border-[#e48a49] text-[#17110c] font-semibold'
                            : 'bg-[#271e18] border-[#4a3628] text-[#e3d2be] hover:bg-[#362920]'
                        }`}
                      >
                        {zone.name}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1 bg-[#18120e] p-1 rounded border border-[#38291e]">
                    {QUALITY_TIERS.map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() =>
                          onAtmosphereChange({
                            ...atmosphere,
                            qualityTier: q.id,
                          })
                        }
                        className={`px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          atmosphere.qualityTier === q.id
                            ? 'bg-[#463325] text-[#f8e7d3]'
                            : 'text-[#9e8670] hover:text-[#dfd0be]'
                        }`}
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#bfa58c] whitespace-nowrap">
                    Mem {loader.memoryUsedMb.toFixed(1)}/{loader.memoryBudgetMb} MB · Evicted {loader.evictedCount}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
