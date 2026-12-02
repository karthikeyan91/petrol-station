import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ScalableAssetManager } from '../sim/assetManager';
import { StationAudioEngine } from '../sim/audio';
import {
  BAY_POSITIONS,
  cleanForecourt,
  computeSignFlicker,
  createInitialStationState,
  movePlayerStoreToggle,
  orderFuelTanker,
  pickupStoreShelfItem,
  refuelPlayerTank,
  restockAllShelves,
  restockStoreItem,
  serveStoreCustomer,
  servicePumps,
  serviceSignElectrical,
  setRefuelMode,
  spawnRefuelingVehicle,
  spawnStoreCustomer,
  startRefuelingBay,
  stepStationSimulation,
  STORE_BOUNDS,
  STORE_SHELVES,
  triggerContextInteract,
} from '../sim/stationSim';
import type {
  AssetLoaderSnapshot,
  AtmosphereSettings,
  CameraPresetId,
  GamePhase,
  ProjectedLabel,
  RefuelMode,
  StationState,
  StoreCategory,
  VehicleKind,
  ZoneConfig,
  ZoneId,
} from '../sim/types';
import { ZONES } from '../sim/zones';
import { animateCharacterRig, buildCharacterRig, type CharacterRig } from './characters';
import {
  buildConvenienceStore,
  buildPetrolBunkCanopy,
  buildPylonSign,
  buildRuralZoneEnvironment,
  type RuralZoneBuildResult,
} from './models';
import {
  createDustMotesMaterial,
  createHeatShimmerMaterial,
  createSunsetSkyMaterial,
  createVolumetricBeamMaterial,
} from './shaders';
import { createProceduralTextures, type ProceduralTextureBundle } from './textures';
import { buildVehicleMesh, type VehicleRig } from './vehicles';

interface CameraPreset {
  pos: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  follow: { pos: [-11.5, 9.2, 10.4], target: [-4.2, 1.3, -2.4] },
  overview: { pos: [-19.8, 8.4, 24.8], target: [0.4, 2.5, 2.0] },
  pumps: { pos: [-9.8, 3.8, 10.6], target: [0.0, 2.0, 2.4] },
  sign: { pos: [3.2, 6.2, 18.8], target: [12.4, 7.6, 8.0] },
  store: { pos: [-4.2, 6.2, -3.1], target: [-4.2, 1.0, -9.8] },
  highway: { pos: [-29.0, 2.6, 17.5], target: [4.5, 3.6, 5.2] },
};

// Scratch objects outside the render loop (zero GC in tick)
const _sunDir = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _moveRight = new THREE.Vector3();
const _moveForward = new THREE.Vector3();
const _pointer = new THREE.Vector2();
const _projVec = new THREE.Vector3();
const _beamUp = new THREE.Vector3(0, 1, 0);
const _beamQuat = new THREE.Quaternion();
const _horizonCol = new THREE.Color();
const _zenithCol = new THREE.Color();
const _midCol = new THREE.Color();
const _sunCol = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export interface SceneCallbacks {
  onStationUpdate: (state: StationState) => void;
  onLoaderUpdate: (snapshot: AssetLoaderSnapshot) => void;
  onProjectedLabels: (labels: ProjectedLabel[]) => void;
  onOpenStore: () => void;
  onFpsUpdate: (fps: number) => void;
}

export class PetrolBunkSceneController {
  private readonly container: HTMLElement;
  private readonly callbacks: SceneCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly textures: ProceduralTextureBundle;
  private readonly raycaster = new THREE.Raycaster();
  private readonly audio = new StationAudioEngine();
  private readonly assetManager: ScalableAssetManager;

  // Dynamic lights & atmospheric shaders
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly canopyLights: THREE.PointLight[] = [];
  private readonly storeLight: THREE.PointLight;
  private readonly fog: THREE.FogExp2;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly beamMat: THREE.ShaderMaterial;
  private readonly shimmerMat: THREE.ShaderMaterial;
  private readonly dustMat: THREE.ShaderMaterial;
  private readonly beamGroup: THREE.Group;
  private readonly shimmerGroup: THREE.Group;

  // Hero animated & enterable store handles
  private readonly pylonSignMat: THREE.MeshStandardMaterial;
  private readonly pylonNeonMat: THREE.MeshStandardMaterial;
  private readonly pylonLight: THREE.PointLight;
  private readonly bayLightMats: THREE.MeshStandardMaterial[];
  private readonly storeRoofCutawayGroup: THREE.Group;
  private readonly staticInteractables: THREE.Object3D[] = [];
  private readonly shelfInteractables: THREE.Object3D[] = [];

  // Walkable player attendant + walk-in store customers
  private readonly playerRig: CharacterRig;
  private readonly customerRigs = new Map<string, CharacterRig>();
  private readonly customerGroup = new THREE.Group();

  // Disposable zone environment
  private activeZoneBuild: RuralZoneBuildResult | null = null;

  // Live simulation state + vehicle mesh registry
  private stationState: StationState;
  private atmosphere: AtmosphereSettings;
  private readonly vehicleRigs = new Map<string, VehicleRig>();
  private readonly vehicleGroup = new THREE.Group();

  // Camera navigation & input state
  private activeCameraPreset: CameraPresetId = 'overview';
  private cameraTransitionActive = false;
  private readonly camGoalPos = new THREE.Vector3();
  private readonly camGoalTarget = new THREE.Vector3();
  private wasInsideStore = false;
  private readonly keysPressed = new Set<string>();
  private pointerDownX = 0;
  private pointerDownY = 0;

  // Loop & telemetry
  private disposed = false;
  private frameId = 0;
  private lastNow = performance.now();
  private elapsedSec = 0;
  private lastHudPush = 0;
  private lastLabelPush = 0;
  private fpsFrames = 0;
  private fpsLastTime = performance.now();

  constructor(
    container: HTMLElement,
    initialAtmosphere: AtmosphereSettings,
    callbacks: SceneCallbacks,
    initialPhase: GamePhase = 'title',
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.atmosphere = { ...initialAtmosphere };
    this.isSoftwareGl = detectSoftwareWebGL();
    this.stationState = createInitialStationState('mile44', { gamePhase: initialPhase });
    this.activeCameraPreset = initialPhase === 'playing' ? 'follow' : 'overview';

    // 1. Renderer configured for crisp PBR + software-WebGL safety
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'petrol-bunk-canvas');
    container.appendChild(this.renderer.domElement);

    // 2. Scene, Environment Map (RoomEnvironment + PMREM), and Horizon Fog
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    const zone = ZONES.mile44;
    this.fog = new THREE.FogExp2(zone.horizonColor, zone.fogDensity);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(zone.horizonColor);

    // 3. Camera & OrbitControls
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(46, width / Math.max(height, 1), 0.3, 320);
    const startPreset = CAMERA_PRESETS[this.activeCameraPreset];
    this.camera.position.set(...startPreset.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...startPreset.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minPolarAngle = 0.14;
    this.controls.minDistance = 5.0;
    this.controls.maxDistance = 54;
    this.controls.panSpeed = 0.7;
    this.controls.addEventListener('start', () => {
      this.cameraTransitionActive = false;
      if (this.activeCameraPreset === 'follow') {
        this.activeCameraPreset = 'overview';
      }
    });
    this.controls.update();

    // 4. Natural Photographic & Procedural PBR Textures (zero external 404s)
    const maxAniso = this.isSoftwareGl
      ? 1
      : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.textures = createProceduralTextures(maxAniso);

    // 5. Sunset Sky Dome
    this.skyMat = createSunsetSkyMaterial();
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(195, 24, 16), this.skyMat);
    this.scene.add(skyDome);

    // 6. Lighting Rig (1 shadow-casting sunset key + cool dusk HemisphereLight + local PointLights)
    this.sunLight = new THREE.DirectionalLight(0xff9c52, 2.75);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 110;
    const d = 26;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight(0x52658c, 0x6b4228, 0.92);
    this.scene.add(this.hemiLight);

    // Two warm fluorescent canopy bay point lights
    for (const bx of [-3.4, 3.4]) {
      const bayLight = new THREE.PointLight(0xffcb88, 12.5, 18, 1.55);
      bayLight.position.set(bx, 5.1, 2.2);
      this.scene.add(bayLight);
      this.canopyLights.push(bayLight);
    }

    // 7. Build Core Petrol Bunk Structures (Canopy + Pumps, Enterable Roadside Store, Flickering Pylon Sign)
    const canopy = buildPetrolBunkCanopy(this.textures);
    this.bayLightMats = canopy.bayLightMats;
    this.scene.add(canopy.group);
    this.staticInteractables.push(...canopy.pumpHitboxes);

    const store = buildConvenienceStore(this.textures);
    this.storeRoofCutawayGroup = store.roofCutawayGroup;
    this.storeLight = store.storeLight;
    this.scene.add(store.group);
    this.staticInteractables.push(store.storeHitbox);
    this.shelfInteractables.push(...store.shelfHitboxes);

    const pylon = buildPylonSign(this.textures);
    this.pylonSignMat = pylon.signEmissiveMat;
    this.pylonNeonMat = pylon.neonAccentMat;
    this.pylonLight = pylon.signLight;
    this.scene.add(pylon.group);

    // 8. Volumetric Low-Hanging Sunbeam Cones slanting across canopy, pumps, and pylon
    this.beamMat = createVolumetricBeamMaterial();
    this.beamGroup = new THREE.Group();
    const beamConfigs: ReadonlyArray<{
      pos: [number, number, number];
      topR: number;
      botR: number;
      len: number;
    }> = [
      { pos: [-7.0, 7.8, 0.5], topR: 1.5, botR: 5.2, len: 26 },
      { pos: [1.2, 7.6, 3.8], topR: 1.4, botR: 4.8, len: 25 },
      { pos: [10.8, 9.2, 7.2], topR: 1.7, botR: 5.6, len: 28 },
      { pos: [-14.2, 7.0, 8.8], topR: 1.4, botR: 4.8, len: 24 },
      { pos: [5.5, 7.2, -3.5], topR: 1.2, botR: 4.2, len: 23 },
    ];
    for (const cfg of beamConfigs) {
      const geo = new THREE.CylinderGeometry(cfg.topR, cfg.botR, cfg.len, 14, 1, true);
      const beam = new THREE.Mesh(geo, this.beamMat);
      beam.position.set(...cfg.pos);
      this.beamGroup.add(beam);
    }
    this.scene.add(this.beamGroup);

    // 9. Subtle Heat Shimmer Ribbons hovering over sun-baked asphalt & pump apron
    this.shimmerMat = createHeatShimmerMaterial();
    this.shimmerGroup = new THREE.Group();
    const shimmerSpecs: ReadonlyArray<[number, number, number, number]> = [
      [-14, 1.0, 14.5, 0.0],
      [14, 1.0, 15.8, 0.05],
      [0, 0.9, 9.2, -0.04],
      [-2, 1.0, 19.2, 0.02],
    ];
    const shimmerGeo = new THREE.PlaneGeometry(24, 2.1, 16, 4);
    for (const [sx, sy, sz, rotY] of shimmerSpecs) {
      const ribbon = new THREE.Mesh(shimmerGeo, this.shimmerMat);
      ribbon.position.set(sx, sy, sz);
      ribbon.rotation.y = rotY;
      this.shimmerGroup.add(ribbon);
    }
    this.scene.add(this.shimmerGroup);

    // 10. Drifting Golden Dust Motes
    const dustCount = 190;
    const dustPos = new Float32Array(dustCount * 3);
    const dustSeed = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 44;
      dustPos[i * 3 + 1] = 0.5 + Math.random() * 8.5;
      dustPos[i * 3 + 2] = -10 + Math.random() * 34;
      dustSeed[i] = Math.random();
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 1));
    this.dustMat = createDustMotesMaterial();
    this.dustMat.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
    const dustPoints = new THREE.Points(dustGeo, this.dustMat);
    dustPoints.frustumCulled = false;
    this.scene.add(dustPoints);

    // 11. Walkable Station Attendant Rig + Customer Group + Vehicle Group
    this.playerRig = buildCharacterRig(0xc95d22, true, this.textures.contactShadowMap);
    this.scene.add(this.playerRig.group);
    this.scene.add(this.customerGroup);
    this.scene.add(this.vehicleGroup);

    // 12. Scalable Asset Manager + Initial Rural Zone Build
    this.assetManager = new ScalableAssetManager(64, {
      onSnapshot: (snap) => {
        this.callbacks.onLoaderUpdate(snap);
      },
    });
    this.mountZoneGeometry(ZONES.mile44);
    void this.assetManager.transitionToZone('mile44', { chunkScale: 0.4 });

    // Apply initial atmosphere & sync initial actors
    this.applyAtmosphereToScene();
    this.syncVehicleMeshes(0);
    this.syncCharacterMeshes();

    // Pre-warm shaders on hardware GPU (skip on software WebGL)
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind DOM events
    this.bindEvents();

    // Push initial UI snapshot
    this.pushStationSnapshot();
    this.pushProjectedLabels();

    // Start paced render loop
    this.lastNow = performance.now();
    this.tick();
  }

  private mountZoneGeometry(zone: ZoneConfig): void {
    if (this.activeZoneBuild) {
      this.scene.remove(this.activeZoneBuild.group);
      this.activeZoneBuild.dispose();
      this.activeZoneBuild = null;
    }
    const built = buildRuralZoneEnvironment(zone, this.textures);
    this.activeZoneBuild = built;
    this.scene.add(built.group);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private readonly handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(h, 1);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
      this.keysPressed.add(k);
    }
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.key.toLowerCase());
  };

  private readonly handleBlur = (): void => {
    this.keysPressed.clear();
  };

  private readonly handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private readonly handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    if (this.stationState.gamePhase !== 'playing') return;

    const dx = e.clientX - this.pointerDownX;
    const dy = e.clientY - this.pointerDownY;
    // Ignore OrbitControls drags
    if (dx * dx + dy * dy > 36) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_pointer, this.camera);

    const targets: THREE.Object3D[] = [];
    // When inside the store, prioritize shelves & waiting customers first!
    if (this.stationState.player.insideStore) {
      for (const rig of this.customerRigs.values()) {
        targets.push(rig.hitbox);
      }
      targets.push(...this.shelfInteractables);
    } else {
      targets.push(...this.staticInteractables);
      for (const rig of this.vehicleRigs.values()) {
        targets.push(rig.hitbox);
      }
      for (const rig of this.customerRigs.values()) {
        targets.push(rig.hitbox);
      }
    }

    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length === 0) return;

    const data = hits[0].object.userData as {
      interactType?: string;
      bayIndex?: number;
      vehicleId?: string;
      category?: StoreCategory;
      customerId?: string;
    };

    if (data.interactType === 'customer' && data.customerId) {
      this.triggerServeCustomer(data.customerId);
    } else if (data.interactType === 'shelf' && data.category) {
      this.triggerPickupShelf(data.category);
    } else if (data.interactType === 'store') {
      this.toggleEnterStore(true);
    } else if (data.interactType === 'bay' && typeof data.bayIndex === 'number') {
      this.triggerRefuelBay(data.bayIndex);
    } else if (data.interactType === 'vehicle' && data.vehicleId) {
      const veh = this.stationState.vehicles.find((v) => v.id === data.vehicleId);
      if (veh && veh.bayIndex !== null && veh.phase === 'waiting') {
        this.triggerRefuelBay(veh.bayIndex);
      }
    }
  };

  // --- Public Game Lifecycle & Player Actions ---

  public startGame(mode?: RefuelMode): void {
    const selectedMode = mode ?? this.stationState.refuelMode;
    this.stationState = createInitialStationState(this.stationState.activeZone, {
      gamePhase: 'playing',
      refuelMode: selectedMode,
      shiftNumber: 1,
      bestCash: this.stationState.bestCash,
    });
    this.wasInsideStore = false;
    this.activeCameraPreset = 'follow';
    this.cameraTransitionActive = true;
    this.camGoalPos.set(-11.8, 9.0, 11.4);
    this.camGoalTarget.set(this.stationState.player.x, 1.3, this.stationState.player.z);
    this.audio.playChime(1.1);
    this.syncVehicleMeshes(0);
    this.syncCharacterMeshes();
    this.pushStationSnapshot();
    this.pushProjectedLabels();
  }

  public restartShift(advanceShift = false): void {
    const nextShift = advanceShift ? this.stationState.shiftNumber + 1 : this.stationState.shiftNumber;
    this.stationState = createInitialStationState(this.stationState.activeZone, {
      gamePhase: 'playing',
      refuelMode: this.stationState.refuelMode,
      shiftNumber: nextShift,
      bestCash: this.stationState.bestCash,
    });
    this.wasInsideStore = false;
    this.activeCameraPreset = 'follow';
    this.cameraTransitionActive = true;
    this.camGoalPos.set(-11.8, 9.0, 11.4);
    this.camGoalTarget.set(this.stationState.player.x, 1.3, this.stationState.player.z);
    this.audio.playChime(1.15);
    this.syncVehicleMeshes(0);
    this.syncCharacterMeshes();
    this.pushStationSnapshot();
    this.pushProjectedLabels();
  }

  public togglePause(): void {
    if (this.stationState.gamePhase === 'playing') {
      this.stationState.gamePhase = 'paused';
      this.keysPressed.clear();
      this.pushStationSnapshot();
    } else if (this.stationState.gamePhase === 'paused') {
      this.stationState.gamePhase = 'playing';
      this.lastNow = performance.now();
      this.pushStationSnapshot();
    }
  }

  public setRefuelMode(mode: RefuelMode): void {
    setRefuelMode(this.stationState, mode);
    this.audio.playChime(mode === 'auto' ? 0.95 : 1.08);
    this.pushStationSnapshot();
  }

  public toggleEnterStore(forceEnter?: boolean): void {
    const shouldEnter = forceEnter !== undefined ? forceEnter : !this.stationState.player.insideStore;
    movePlayerStoreToggle(this.stationState, shouldEnter);
    this.syncStoreInteriorView(shouldEnter, true);
    this.audio.playChime(shouldEnter ? 1.06 : 0.92);
    this.syncCharacterMeshes();
    this.pushStationSnapshot();
    this.pushProjectedLabels();
  }

  public triggerInteract(): void {
    if (this.stationState.gamePhase !== 'playing') return;
    const res = triggerContextInteract(this.stationState);
    if (res.acted) {
      if (res.kind === 'door_in') {
        this.syncStoreInteriorView(true, true);
      } else if (res.kind === 'door_out') {
        this.syncStoreInteriorView(false, true);
      }
      this.audio.playChime(res.kind === 'customer' ? 1.24 : 1.02);
      this.syncCharacterMeshes();
      this.pushStationSnapshot();
      this.pushProjectedLabels();
    }
  }

  public triggerPickupShelf(category: StoreCategory, specificItemId?: string): void {
    if (!this.stationState.player.insideStore) {
      movePlayerStoreToggle(this.stationState, true);
      this.syncStoreInteriorView(true, true);
    }
    const shelf = STORE_SHELVES.find((s) => s.category === category);
    if (shelf) {
      this.stationState.player.x = shelf.x;
      this.stationState.player.z = shelf.z + 1.05;
      this.stationState.player.heading = Math.PI;
    }
    if (pickupStoreShelfItem(this.stationState, category, specificItemId)) {
      this.audio.playChime(1.04);
    }
    this.syncCharacterMeshes();
    this.pushStationSnapshot();
    this.pushProjectedLabels();
  }

  public triggerServeCustomer(customerId: string): void {
    const cust = this.stationState.customers.find((c) => c.id === customerId);
    if (!cust) return;
    if (!this.stationState.player.insideStore) {
      movePlayerStoreToggle(this.stationState, true);
      this.syncStoreInteriorView(true, true);
    }
    // Step attendant right up to the counter facing the customer
    this.stationState.player.x = cust.x;
    this.stationState.player.z = cust.z - 1.05;
    this.stationState.player.heading = 0;

    const result = serveStoreCustomer(this.stationState, customerId, true);
    if (result.served) {
      this.audio.playChime(1.26);
    }
    this.syncCharacterMeshes();
    this.pushStationSnapshot();
    this.pushProjectedLabels();
  }

  public triggerRestockStoreItem(itemId: string): void {
    if (restockStoreItem(this.stationState, itemId)) {
      this.audio.playChime(0.96);
    }
    this.pushStationSnapshot();
  }

  public triggerRestockAll(): void {
    if (restockAllShelves(this.stationState)) {
      this.audio.playChime(1.1);
    }
    this.pushStationSnapshot();
  }

  public triggerCallCustomer(): void {
    const spawned = spawnStoreCustomer(this.stationState);
    if (spawned) {
      this.audio.playChime(0.92);
    } else {
      this.stationState.activeNotice = 'All 3 store counter spots are currently full!';
      this.stationState.noticeTimer = 3.5;
    }
    this.syncCharacterMeshes();
    this.pushStationSnapshot();
    this.pushProjectedLabels();
  }

  public triggerRefuelBay(bayIndex: number): void {
    if (startRefuelingBay(this.stationState, bayIndex)) {
      this.audio.playChime(0.88);
      this.pushStationSnapshot();
      this.pushProjectedLabels();
    }
  }

  public triggerRefuelPlayer(): void {
    const added = refuelPlayerTank(this.stationState, 25);
    if (added > 0) {
      this.audio.playChime(1.05);
    }
    this.pushStationSnapshot();
  }

  public triggerSpawnVehicle(kind?: VehicleKind): void {
    spawnRefuelingVehicle(this.stationState, kind);
    this.pushStationSnapshot();
  }

  public triggerOrderTanker(): void {
    if (orderFuelTanker(this.stationState)) {
      this.audio.playChime(1.2);
    }
    this.pushStationSnapshot();
  }

  public triggerServicePumps(): void {
    if (servicePumps(this.stationState)) {
      this.audio.playChime(1.12);
    }
    this.pushStationSnapshot();
  }

  public triggerServiceSign(): void {
    if (serviceSignElectrical(this.stationState)) {
      this.audio.playChime(1.18);
    }
    this.pushStationSnapshot();
  }

  public triggerCleanForecourt(): void {
    if (cleanForecourt(this.stationState)) {
      this.audio.playChime(1.06);
    }
    this.pushStationSnapshot();
  }

  public toggleMute(): boolean {
    return this.audio.toggleMute();
  }

  public setCameraPreset(presetId: CameraPresetId): void {
    this.activeCameraPreset = presetId;
    if (presetId === 'follow') {
      this.syncStoreInteriorView(this.stationState.player.insideStore, true);
      return;
    }
    const preset = CAMERA_PRESETS[presetId];
    this.camGoalPos.set(...preset.pos);
    this.camGoalTarget.set(...preset.target);
    this.cameraTransitionActive = true;
    // If inspecting the store camera preset directly, keep roof open if player is inside
    this.storeRoofCutawayGroup.visible = !this.stationState.player.insideStore && presetId !== 'store';
  }

  private syncStoreInteriorView(inside: boolean, snapCamera: boolean): void {
    this.wasInsideStore = inside;
    this.storeRoofCutawayGroup.visible = !inside;
    this.storeLight.intensity = inside ? 24.0 : 10.5;
    if (snapCamera) {
      this.activeCameraPreset = 'follow';
      if (inside) {
        // Positioned cleanly north of the petrol canopy roof (z = -3.1) for an unobstructed view of all 3 shelves & counter
        this.camGoalPos.set(STORE_BOUNDS.doorX, 6.2, -3.1);
        this.camGoalTarget.set(STORE_BOUNDS.doorX, 1.0, -9.8);
      } else {
        this.camGoalPos.set(this.stationState.player.x - 7.5, 8.8, this.stationState.player.z + 13.5);
        this.camGoalTarget.set(this.stationState.player.x, 1.25, this.stationState.player.z);
      }
      if (this.isSoftwareGl) {
        this.camera.position.copy(this.camGoalPos);
        this.controls.target.copy(this.camGoalTarget);
        this.controls.update();
        this.cameraTransitionActive = false;
      } else {
        this.cameraTransitionActive = true;
      }
    }
  }

  public updateAtmosphere(next: AtmosphereSettings): void {
    this.atmosphere = { ...next };
    if (!this.isSoftwareGl) {
      const pr =
        next.qualityTier === 'high'
          ? Math.min(window.devicePixelRatio || 1, 2)
          : next.qualityTier === 'balanced'
            ? 1.25
            : Math.min(window.devicePixelRatio || 1, 1.5);
      this.renderer.setPixelRatio(pr);
      this.dustMat.uniforms.uPixelRatio.value = pr;
    }
    this.applyAtmosphereToScene();
  }

  private applyAtmosphereToScene(): void {
    const zone = ZONES[this.stationState.activeZone];
    const elev = this.atmosphere.sunElevation;
    const elevNorm = THREE.MathUtils.clamp((elev - 0.04) / 0.28, 0, 1);

    const azimuth = -2.35;
    _sunDir
      .set(Math.cos(azimuth) * Math.cos(elev), Math.sin(elev), Math.sin(azimuth) * Math.cos(elev))
      .normalize();

    this.sunLight.position.copy(_sunDir).multiplyScalar(68);
    this.sunLight.intensity = 1.85 + elevNorm * 1.45;
    _sunCol.setHex(zone.sunTint).lerp(new THREE.Color(0xffe0b0), elevNorm * 0.45);
    this.sunLight.color.copy(_sunCol);

    _zenithCol.setHex(0x16192c).lerp(new THREE.Color(0x364a6e), elevNorm);
    _midCol.setHex(0x6b2f2d).lerp(new THREE.Color(0xa6583a), elevNorm);
    _horizonCol.setHex(zone.horizonColor).lerp(new THREE.Color(0xe69f5c), elevNorm * 0.45);

    this.skyMat.uniforms.uSunDir.value.copy(_sunDir);
    this.skyMat.uniforms.uZenithColor.value.copy(_zenithCol);
    this.skyMat.uniforms.uMidColor.value.copy(_midCol);
    this.skyMat.uniforms.uHorizonColor.value.copy(_horizonCol);
    this.skyMat.uniforms.uSunColor.value.copy(_sunCol);

    this.fog.color.copy(_horizonCol);
    this.fog.density = zone.fogDensity * this.atmosphere.fogIntensity;
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(_horizonCol);
    }

    _beamQuat.setFromUnitVectors(_beamUp, _sunDir);
    this.beamGroup.children.forEach((child) => {
      child.quaternion.copy(_beamQuat);
    });
    this.beamMat.uniforms.uColor.value.copy(_sunCol);
    this.beamMat.uniforms.uIntensity.value =
      (0.17 + (1 - elevNorm * 0.3) * 0.16) * Math.min(1.45, this.atmosphere.fogIntensity);

    this.shimmerGroup.visible = this.atmosphere.heatShimmer;
    this.shimmerMat.uniforms.uStrength.value = this.atmosphere.heatShimmer ? 0.8 + elevNorm * 0.45 : 0;

    this.hemiLight.color.copy(_zenithCol).offsetHSL(0, 0.05, 0.28);
    this.hemiLight.groundColor.setHex(zone.terrainColor);
  }

  public async switchZone(zoneId: ZoneId): Promise<void> {
    if (zoneId === this.stationState.activeZone) return;
    this.stationState.activeZone = zoneId;
    this.stationState.activeNotice = `Streaming ${ZONES[zoneId].name}...`;
    this.stationState.noticeTimer = 4;
    this.pushStationSnapshot();

    const completed = await this.assetManager.transitionToZone(zoneId, {
      chunkScale: this.isSoftwareGl ? 0.5 : 1.0,
    });
    if (!completed || this.disposed) return;

    this.mountZoneGeometry(ZONES[zoneId]);
    this.applyAtmosphereToScene();
    this.stationState.activeNotice = `Arrived at ${ZONES[zoneId].name}.`;
    this.stationState.noticeTimer = 4.5;
    this.audio.playChime(1.1);
    this.pushStationSnapshot();
  }

  private pushStationSnapshot(): void {
    this.callbacks.onStationUpdate({
      ...this.stationState,
      player: {
        ...this.stationState.player,
        nearbyPrompt: this.stationState.player.nearbyPrompt
          ? { ...this.stationState.player.nearbyPrompt }
          : null,
      },
      vehicles: this.stationState.vehicles.map((v) => ({ ...v })),
      customers: this.stationState.customers.map((c) => ({ ...c })),
      storeItems: this.stationState.storeItems.map((i) => ({ ...i })),
      inventory: { ...this.stationState.inventory },
      maintenance: { ...this.stationState.maintenance },
      endSnapshot: this.stationState.endSnapshot ? { ...this.stationState.endSnapshot } : null,
    });
  }

  private pushProjectedLabels(): void {
    if (this.stationState.gamePhase !== 'playing') {
      this.callbacks.onProjectedLabels([]);
      return;
    }

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const labels: ProjectedLabel[] = [];

    const project = (wx: number, wy: number, wz: number): { x: number; y: number } | null => {
      _projVec.set(wx, wy, wz).project(this.camera);
      if (_projVec.z < -1 || _projVec.z > 1) return null;
      const sx = (_projVec.x * 0.5 + 0.5) * w;
      const sy = (-_projVec.y * 0.5 + 0.5) * h;
      if (sx < 40 || sx > w - 40 || sy < 72 || sy > h - 140) return null;
      return { x: sx, y: sy };
    };

    // 1. Inside store: project waiting customer orders & 3 shelf markers
    if (this.stationState.player.insideStore) {
      for (const shelf of STORE_SHELVES) {
        const pt = project(shelf.x, 2.7, shelf.z - 0.3);
        if (pt) {
          labels.push({
            id: `shelf-${shelf.category}`,
            x: pt.x,
            y: pt.y,
            title: shelf.label,
            subtitle: 'Click to pick up',
            progress: 1,
            tone: 'neutral',
            actionKind: 'shelf',
            actionId: shelf.category,
          });
        }
      }
    }

    for (const c of this.stationState.customers) {
      if (c.phase !== 'waiting' && c.phase !== 'entering') continue;
      const pt = project(c.x, 2.15, c.z);
      if (!pt) continue;
      const ratio = c.patience / Math.max(1, c.maxPatience);
      labels.push({
        id: `cust-${c.id}`,
        x: pt.x,
        y: pt.y,
        title: `${c.name}`,
        subtitle: `Browsing: ${c.requestedItemName} ($${c.offerPrice} · self-pay or click)`,
        progress: ratio,
        tone: 'amber',
        actionKind: 'customer',
        actionId: c.id,
      });
    }

    // 2. Outside bays: project parked vehicles waiting or refueling
    if (!this.stationState.player.insideStore) {
      for (const v of this.stationState.vehicles) {
        if (v.bayIndex === null || (v.phase !== 'waiting' && v.phase !== 'refueling')) continue;
        const bay = BAY_POSITIONS[v.bayIndex];
        const pt = project(bay.x, 3.3, bay.z);
        if (!pt) continue;
        if (v.phase === 'refueling') {
          const pct = v.fuelDelivered / Math.max(1, v.fuelRequested);
          labels.push({
            id: `bay-${v.bayIndex}`,
            x: pt.x,
            y: pt.y,
            title: `Bay ${v.bayIndex + 1} · ${this.stationState.refuelMode === 'auto' ? 'Auto Pumping' : 'Pumping'}`,
            subtitle: `${Math.round(v.fuelDelivered)}/${v.fuelRequested}L ${v.fuelType}`,
            progress: pct,
            tone: 'green',
          });
        } else {
          const selfServeWait = Math.min(18, v.maxPatience);
          const waitLeft = 1 - v.waitTimer / Math.max(1, selfServeWait);
          labels.push({
            id: `bay-${v.bayIndex}`,
            x: pt.x,
            y: pt.y,
            title: `Bay ${v.bayIndex + 1} · ${v.label}`,
            subtitle:
              this.stationState.refuelMode === 'auto'
                ? `Auto-hookup (${v.fuelRequested}L ${v.fuelType})...`
                : `Waiting (${v.fuelRequested}L ${v.fuelType} · click or self-serve)`,
            progress: Math.max(0, waitLeft),
            tone: 'amber',
            actionKind: 'bay',
            actionId: String(v.bayIndex),
          });
        }
      }
    }

    this.callbacks.onProjectedLabels(labels);
  }

  private syncVehicleMeshes(dt: number): void {
    const liveIds = new Set<string>();

    for (const v of this.stationState.vehicles) {
      liveIds.add(v.id);
      let rig = this.vehicleRigs.get(v.id);
      if (!rig) {
        rig = buildVehicleMesh(v.kind, v.colorHex, v.accentHex, this.textures, v.id);
        this.vehicleRigs.set(v.id, rig);
        this.vehicleGroup.add(rig.group);
      }

      const prevX = rig.group.position.x;
      const prevZ = rig.group.position.z;
      rig.group.position.set(v.x, 0.04, v.z);
      rig.group.rotation.y = v.heading;

      const isMoving = v.phase !== 'waiting' && v.phase !== 'refueling';
      if (isMoving && dt > 0) {
        const distMoved = Math.hypot(v.x - prevX, v.z - prevZ);
        const spinDelta = distMoved > 0.0001 && distMoved < 5 ? distMoved * 2.1 : v.speed * dt * 2.1;
        for (const w of rig.wheels) {
          w.rotation.z -= spinDelta;
        }
      }

      if (v.phase === 'waiting') {
        const blink = Math.sin(this.elapsedSec * 7.5) > 0 ? 2.4 : 0.15;
        rig.beaconMat.emissiveIntensity = blink;
        rig.beaconMat.emissive.setHex(0xff9f2e);
      } else if (v.phase === 'refueling') {
        rig.beaconMat.emissiveIntensity = 2.0;
        rig.beaconMat.emissive.setHex(0x6bd97d);
      } else {
        rig.beaconMat.emissiveIntensity = 0;
      }
    }

    for (const [id, rig] of this.vehicleRigs.entries()) {
      if (!liveIds.has(id)) {
        this.vehicleGroup.remove(rig.group);
        this.vehicleRigs.delete(id);
      }
    }
  }

  private syncCharacterMeshes(): void {
    // 1. Walkable Player Attendant
    const p = this.stationState.player;
    const floorY = p.insideStore ? 0.26 : 0.16;
    this.playerRig.group.position.set(p.x, floorY, p.z);
    this.playerRig.group.rotation.y = p.heading;
    animateCharacterRig(this.playerRig, p.walkCycle, p.speed > 0.1, p.carriedCategory);

    // Trigger interior roof cutaway & smooth camera transition when walking across the store threshold!
    if (p.insideStore !== this.wasInsideStore) {
      this.syncStoreInteriorView(p.insideStore, this.activeCameraPreset === 'follow');
    }

    // 2. Walk-in Store Customers
    const liveCustIds = new Set<string>();
    for (const c of this.stationState.customers) {
      liveCustIds.add(c.id);
      let rig = this.customerRigs.get(c.id);
      if (!rig) {
        rig = buildCharacterRig(c.shirtHex, false, this.textures.contactShadowMap, c.id);
        this.customerRigs.set(c.id, rig);
        this.customerGroup.add(rig.group);
      }
      const cy = c.z <= STORE_BOUNDS.maxZ + 0.2 ? 0.26 : 0.16;
      rig.group.position.set(c.x, cy, c.z);
      rig.group.rotation.y = c.heading;
      const walking = c.phase !== 'waiting';
      const carrying = c.phase === 'served_leaving' ? c.requestedCategory : null;
      animateCharacterRig(rig, c.walkCycle, walking, carrying);
    }

    for (const [id, rig] of this.customerRigs.entries()) {
      if (!liveCustIds.has(id)) {
        this.customerGroup.remove(rig.group);
        this.customerRigs.delete(id);
      }
    }
  }

  private readPlayerMoveInput(): { x: number; z: number } {
    if (this.stationState.gamePhase !== 'playing' || this.keysPressed.size === 0) {
      return { x: 0, z: 0 };
    }
    // Screen-relative movement projected onto XZ plane so W always walks "up" on screen (north into store!)
    this.camera.getWorldDirection(_moveForward);
    _moveForward.y = 0;
    if (_moveForward.lengthSq() < 1e-4) {
      _moveForward.set(0, 0, -1);
    } else {
      _moveForward.normalize();
    }
    _moveRight.crossVectors(_moveForward, _beamUp).normalize();

    let mx = 0;
    let mz = 0;
    if (this.keysPressed.has('w') || this.keysPressed.has('arrowup')) {
      mx += _moveForward.x;
      mz += _moveForward.z;
    }
    if (this.keysPressed.has('s') || this.keysPressed.has('arrowdown')) {
      mx -= _moveForward.x;
      mz -= _moveForward.z;
    }
    if (this.keysPressed.has('d') || this.keysPressed.has('arrowright')) {
      mx += _moveRight.x;
      mz += _moveRight.z;
    }
    if (this.keysPressed.has('a') || this.keysPressed.has('arrowleft')) {
      mx -= _moveRight.x;
      mz -= _moveRight.z;
    }
    return { x: mx, z: mz };
  }

  private updateCameraNavigation(dt: number): void {
    const k = 1 - Math.exp(-5.5 * dt);

    if (this.stationState.gamePhase === 'title') {
      // Gentle slow dusk orbit on title screen
      const angle = this.elapsedSec * 0.08;
      _targetPos.set(-19.2 + Math.sin(angle) * 2.4, 8.4, 24.4 + Math.cos(angle) * 1.4);
      _targetLook.set(0.4, 2.5, 2.0);
      this.camera.position.lerp(_targetPos, k * 0.5);
      this.controls.target.lerp(_targetLook, k * 0.5);
      this.controls.update();
      return;
    }

    if (this.cameraTransitionActive) {
      this.camera.position.lerp(this.camGoalPos, k);
      this.controls.target.lerp(this.camGoalTarget, k);
      if (
        this.camera.position.distanceToSquared(this.camGoalPos) < 0.02 &&
        this.controls.target.distanceToSquared(this.camGoalTarget) < 0.02
      ) {
        this.cameraTransitionActive = false;
      }
    } else if (this.activeCameraPreset === 'follow') {
      const p = this.stationState.player;
      if (p.insideStore) {
        // Unobstructed angled diorama view north of the petrol canopy showing all 3 shelves, counter & customers
        _targetPos.set(STORE_BOUNDS.doorX + (p.x - STORE_BOUNDS.doorX) * 0.25, 6.2, -3.1);
        _targetLook.set(STORE_BOUNDS.doorX + (p.x - STORE_BOUNDS.doorX) * 0.3, 1.0, -9.8);
      } else {
        // Third-person follow camera over the forecourt & pump island
        _targetPos.set(p.x - 7.5, 8.8, p.z + 13.5);
        _targetLook.set(p.x, 1.3, p.z);
      }
      this.camera.position.lerp(_targetPos, k);
      this.controls.target.lerp(_targetLook, k);
    }

    this.controls.update();
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private readonly tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastNow) / 1000;
    this.lastNow = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.08);
    this.elapsedSec += dt;

    // 1. Step simulation with player WASD input
    const moveInput = this.readPlayerMoveInput();
    const simResult = stepStationSimulation(this.stationState, dt, moveInput);
    if (simResult.completedRefuel) {
      this.audio.playChime(1.22);
      this.pushStationSnapshot();
    } else if (simResult.customerLost) {
      this.audio.playChime(0.55);
      this.pushStationSnapshot();
    } else if (simResult.gameEnded) {
      this.audio.playChime(this.stationState.gamePhase === 'victory' ? 1.4 : 0.45);
      this.pushStationSnapshot();
    }

    // 2. Sync 3D vehicles & walkable characters
    this.syncVehicleMeshes(dt);
    this.syncCharacterMeshes();

    // 3. Animate flickering main pylon signboard & secondary canopy tube, coupled to signHealth upkeep
    const signHealthNorm = THREE.MathUtils.clamp(this.stationState.maintenance.signHealth / 100, 0.15, 1.0);
    const rawFlicker = computeSignFlicker(this.elapsedSec, this.atmosphere.signFlicker);
    // Healthy ballast (>= 90%) stays steady & bright; worn ballast dips harder and dims slightly
    const wearBlend = signHealthNorm >= 0.9 ? 0.12 : 1.0 - (signHealthNorm - 0.15) * 0.65;
    const mainFlicker = THREE.MathUtils.lerp(1.0, rawFlicker, wearBlend) * (0.58 + signHealthNorm * 0.42);
    this.pylonSignMat.emissiveIntensity = 0.25 + mainFlicker * 1.45;
    this.pylonNeonMat.emissiveIntensity = 0.35 + mainFlicker * 2.85;
    this.pylonLight.intensity = 2.0 + mainFlicker * 16.5;

    if (this.bayLightMats[1]) {
      const bayFlicker = computeSignFlicker(
        this.elapsedSec * 1.37 + 2.4,
        this.atmosphere.signFlicker,
      );
      const baySteady = THREE.MathUtils.lerp(1.0, bayFlicker, wearBlend);
      this.bayLightMats[1].emissiveIntensity = 0.7 + baySteady * 1.3;
      if (this.canopyLights[1]) {
        this.canopyLights[1].intensity = 8.5 + baySteady * 4.2;
      }
    }

    // 4. Update shader uniforms
    this.skyMat.uniforms.uTime.value = this.elapsedSec;
    this.beamMat.uniforms.uTime.value = this.elapsedSec;
    this.shimmerMat.uniforms.uTime.value = this.elapsedSec;
    this.dustMat.uniforms.uTime.value = this.elapsedSec;

    // 5. Update audio engine
    this.audio.updateContinuous(mainFlicker, simResult.activePumping);

    // 6. Smooth follow / orbit camera navigation
    this.updateCameraNavigation(dt);

    // 7. Render frame
    this.renderer.render(this.scene, this.camera);

    // 8. Throttled projected 3D labels (<= 10 Hz)
    if (now - this.lastLabelPush > 100) {
      this.lastLabelPush = now;
      this.pushProjectedLabels();
    }

    // 9. Throttled HUD state updates (<= 6 Hz)
    if (now - this.lastHudPush > 160) {
      this.lastHudPush = now;
      this.pushStationSnapshot();
    }

    // 10. FPS readout once per second
    this.fpsFrames++;
    if (now - this.fpsLastTime >= 1000) {
      const fps = Math.round((this.fpsFrames * 1000) / (now - this.fpsLastTime));
      this.callbacks.onFpsUpdate(fps);
      this.fpsFrames = 0;
      this.fpsLastTime = now;
    }

    // Schedule next frame (software WebGL uses fence-synced afterDraw pacing)
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.controls.dispose();
    this.audio.dispose();
    this.assetManager.disposeAll();
    this.activeZoneBuild?.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
