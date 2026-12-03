import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ScalableAssetManager } from '../sim/assetManager';
import { StationAudioEngine } from '../sim/audio';
import {
  BAY_POSITIONS,
  cleanForecourt,
  computeDayNightState,
  computeSignFlicker,
  createInitialStationState,
  hireStaffRole,
  movePlayerStoreToggle,
  orderFuelTanker,
  pickupStoreShelfItem,
  refuelPlayerTank,
  restockAllShelves,
  restockStoreItem,
  serveStoreCustomer,
  servicePumps,
  serviceRestroom,
  serviceSignElectrical,
  setDayNightCycle,
  setRefuelMode,
  setTimeOfDay,
  setWeatherMode,
  spawnRefuelingVehicle,
  spawnStoreCustomer,
  startRefuelingBay,
  stepStationSimulation,
  STORE_BOUNDS,
  STORE_SHELVES,
  toggleDayNightMode,
  triggerCarWash,
  triggerContextInteract,
  triggerGarageRepair,
} from '../sim/stationSim';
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
  VehicleKind,
  WeatherMode,
  ZoneConfig,
  ZoneId,
} from '../sim/types';
import { ZONES } from '../sim/zones';
import { animateCharacterRig, buildCharacterRig, type CharacterRig } from './characters';
import {
  buildConvenienceStore,
  buildOutdoorRestroom,
  buildPetrolBunkCanopy,
  buildPylonSign,
  buildRuralZoneEnvironment,
  type RuralZoneBuildResult,
} from './models';
import {
  buildCarWashFacility,
  buildEvChargingPlaza,
  buildFuelTankerRig,
  buildHighwayDiner,
  buildMechanicGarage,
  buildSecurityAndAtmProps,
  buildTruckWeighbridge,
  type CarWashBuildResult,
  type DinerBuildResult,
  type EvPlazaBuildResult,
  type FuelTankerBuildResult,
  type GarageBuildResult,
  type SecurityAndAtmBuildResult,
  type WeighbridgeBuildResult,
} from './plazaFacilities';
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
  follow: { pos: [-28.5, 8.2, -8.0], target: [-18.0, 1.4, -13.2] },
  overview: { pos: [-52.0, 38.0, 76.0], target: [0.0, 2.2, -5.0] },
  pumps: { pos: [-28.0, 7.6, 22.0], target: [0.0, 2.4, 5.2] },
  sign: { pos: [34.0, 9.6, 35.0], target: [53.5, 9.6, 18.5] },
  store: { pos: [-18.0, 8.6, -11.6], target: [-18.0, 1.0, -23.5] },
  restroom: { pos: [27.5, 5.2, -9.2], target: [24.5, 1.9, -22.2] },
  highway: { pos: [-68.0, 4.8, 36.5], target: [4.0, 4.5, 8.0] },
  carwash: { pos: [-38.0, 9.2, 21.0], target: [-50.5, 2.2, 5.5] },
  ev: { pos: [-34.0, 9.0, -10.5], target: [-43.0, 2.0, -24.5] },
  diner: { pos: [4.5, 7.6, -12.0], target: [3.5, 2.0, -25.2] },
  garage: { pos: [37.0, 8.5, 1.5], target: [43.5, 2.5, -14.5] },
  weighbridge: { pos: [30.0, 7.5, 24.5], target: [40.5, 2.2, 10.5] },
};

// Scratch objects outside the render loop (zero GC in tick)
const _sunDir = new THREE.Vector3();
const _moonDir = new THREE.Vector3();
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
const _hemiSkyCol = new THREE.Color();
const _hemiGroundCol = new THREE.Color();
const _tmpCol = new THREE.Color();

const NOON_ZENITH = new THREE.Color(0x3a77bd);
const NOON_MID = new THREE.Color(0x8ec0ec);
const NOON_HORIZON = new THREE.Color(0xe1ebf4);
const NOON_SUN = new THREE.Color(0xfffef8);
const NOON_HEMI_SKY = new THREE.Color(0xdceeff);

const GOLDEN_ZENITH = new THREE.Color(0x304c7a);
const GOLDEN_MID = new THREE.Color(0xb87654);
const GOLDEN_HORIZON = new THREE.Color(0xe6ac78);
const GOLDEN_SUN = new THREE.Color(0xffd79e);

const NIGHT_ZENITH = new THREE.Color(0x070b17);
const NIGHT_MID = new THREE.Color(0x10192e);
const NIGHT_HORIZON = new THREE.Color(0x1a2740);
const MOON_LIGHT_COL = new THREE.Color(0x9bb8e8);
const NIGHT_HEMI_SKY = new THREE.Color(0x243454);
const NIGHT_HEMI_GROUND = new THREE.Color(0x141926);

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
  private readonly restroomLight: THREE.PointLight;
  private readonly restroomSconceMat: THREE.MeshStandardMaterial;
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
  private readonly concreteMat: THREE.MeshStandardMaterial;
  private readonly storeRoofCutawayGroup: THREE.Group;
  private readonly staticInteractables: THREE.Object3D[] = [];
  private readonly shelfInteractables: THREE.Object3D[] = [];
  private readonly shelfProductSlots: Record<StoreCategory, THREE.Object3D[]>;
  private currentLampBoost = 0.25;
  private currentNightFactor = 0.9;

  // Expanded Plaza Facilities, Security & Visible Tanker Truck
  private readonly carWashBuilt: CarWashBuildResult;
  private readonly evPlazaBuilt: EvPlazaBuildResult;
  private readonly dinerBuilt: DinerBuildResult;
  private readonly garageBuilt: GarageBuildResult;
  private readonly weighbridgeBuilt: WeighbridgeBuildResult;
  private readonly securityBuilt: SecurityAndAtmBuildResult;
  private readonly tankerBuilt: FuelTankerBuildResult;

  // Dynamic 3D Rainstorm Particle Curtain
  private readonly rainLines: THREE.LineSegments;
  private readonly rainPositions: Float32Array;
  private readonly rainDropCount = 520;

  // Walkable player attendant + counter clerk + mechanic + hired staff + walking drivers + customers
  private readonly playerRig: CharacterRig;
  private readonly clerkRig: CharacterRig;
  private readonly mechanicRig: CharacterRig;
  private readonly staffRigs: Record<StaffRole, CharacterRig>;
  private readonly walkingDriverRigs = new Map<string, CharacterRig>();
  private readonly walkingDriverGroup = new THREE.Group();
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
    this.activeCameraPreset = 'overview';

    // 1. Renderer configured for crisp PBR + software-WebGL safety
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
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
    this.scene.environmentIntensity = 0.45;
    pmrem.dispose();

    const zone = ZONES.mile44;
    this.fog = new THREE.FogExp2(zone.horizonColor, zone.fogDensity);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(zone.horizonColor);

    // 3. Camera & OrbitControls (scaled for expanded 92x52m 4-bay highway travel plaza)
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(46, width / Math.max(height, 1), 0.3, 640);
    const startPreset = CAMERA_PRESETS[this.activeCameraPreset];
    this.camera.position.set(...startPreset.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...startPreset.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minPolarAngle = 0.14;
    this.controls.minDistance = 5.5;
    this.controls.maxDistance = 148;
    this.controls.panSpeed = 0.9;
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

    // 5. Dynamic 24-Hour Day-Night Sky Dome
    this.skyMat = createSunsetSkyMaterial();
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(390, 28, 18), this.skyMat);
    this.scene.add(skyDome);

    // 6. Lighting Rig (Crisp natural Noon sun key + Daylight HemisphereLight + auto-scaled Night/Dusk PointLights)
    this.sunLight = new THREE.DirectionalLight(0xfffef8, 2.9);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 220;
    const d = 78;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight(0xdceeff, 0x9c988d, 1.15);
    this.scene.add(this.hemiLight);

    // Three crisp daylight-white fluorescent canopy bay point lights spanning all 4 lanes (auto-brighten at night)
    for (const bx of [-15.5, 0.0, 15.5]) {
      const bayLight = new THREE.PointLight(0xf4f8ff, 4.5, 48, 1.35);
      bayLight.position.set(bx, 6.1, 4.2);
      this.scene.add(bayLight);
      this.canopyLights.push(bayLight);
    }

    // 7. Build Core Petrol Bunk Structures (4-Bay Mega Canopy + Pumps, Highway Mart, Outdoor Restroom, Pylon Sign)
    const canopy = buildPetrolBunkCanopy(this.textures);
    this.bayLightMats = canopy.bayLightMats;
    this.concreteMat = canopy.concreteMat;
    this.scene.add(canopy.group);
    this.staticInteractables.push(...canopy.pumpHitboxes);

    const store = buildConvenienceStore(this.textures);
    this.storeRoofCutawayGroup = store.roofCutawayGroup;
    this.storeLight = store.storeLight;
    this.shelfProductSlots = store.shelfProductSlots;
    this.scene.add(store.group);
    this.staticInteractables.push(store.storeHitbox);
    this.shelfInteractables.push(...store.shelfHitboxes);

    const restroom = buildOutdoorRestroom(this.textures);
    this.restroomLight = restroom.restroomLight;
    this.restroomSconceMat = restroom.sconceBulbMat;
    this.scene.add(restroom.group);
    this.staticInteractables.push(restroom.restroomHitbox);

    const pylon = buildPylonSign(this.textures);
    this.pylonSignMat = pylon.signEmissiveMat;
    this.pylonNeonMat = pylon.neonAccentMat;
    this.pylonLight = pylon.signLight;
    this.scene.add(pylon.group);

    // 7b. Build Expanded Travel Plaza Facilities (Car Wash, EV Solar Plaza, Highway Diner, 2-Bay Garage, Weighbridge, Security/ATM & 3D Tanker Truck)
    this.carWashBuilt = buildCarWashFacility(this.textures);
    this.scene.add(this.carWashBuilt.group, this.carWashBuilt.washCarRig.group);
    this.staticInteractables.push(this.carWashBuilt.hitbox);

    this.evPlazaBuilt = buildEvChargingPlaza(this.textures);
    this.scene.add(this.evPlazaBuilt.group);
    for (const evRig of this.evPlazaBuilt.evCarRigs) {
      this.scene.add(evRig.group);
    }

    this.dinerBuilt = buildHighwayDiner(this.textures);
    this.scene.add(this.dinerBuilt.group);

    this.garageBuilt = buildMechanicGarage(this.textures);
    this.scene.add(this.garageBuilt.group);
    this.staticInteractables.push(this.garageBuilt.hitbox);

    this.weighbridgeBuilt = buildTruckWeighbridge(this.textures);
    this.scene.add(this.weighbridgeBuilt.group, this.weighbridgeBuilt.scaleTruckRig.group);

    this.securityBuilt = buildSecurityAndAtmProps(this.textures);
    this.scene.add(this.securityBuilt.group);

    this.tankerBuilt = buildFuelTankerRig(this.textures);
    this.tankerBuilt.group.visible = false;
    this.scene.add(this.tankerBuilt.group, this.tankerBuilt.hoseMesh);

    // 8. Volumetric Sunbeam Cones (visible only during golden hour / dawn & sunset, hidden at clean white Noon)
    this.beamMat = createVolumetricBeamMaterial();
    this.beamGroup = new THREE.Group();
    const beamConfigs: ReadonlyArray<{
      pos: [number, number, number];
      topR: number;
      botR: number;
      len: number;
    }> = [
      { pos: [-22.0, 10.2, 2.5], topR: 2.2, botR: 7.5, len: 38 },
      { pos: [4.0, 9.8, 6.5], topR: 2.0, botR: 7.0, len: 36 },
      { pos: [32.0, 11.4, 14.0], topR: 2.4, botR: 7.8, len: 40 },
      { pos: [-38.0, 9.4, 16.0], topR: 2.0, botR: 6.8, len: 34 },
      { pos: [18.5, 9.5, -14.0], topR: 1.8, botR: 6.0, len: 34 },
    ];
    for (const cfg of beamConfigs) {
      const geo = new THREE.CylinderGeometry(cfg.topR, cfg.botR, cfg.len, 14, 1, true);
      const beam = new THREE.Mesh(geo, this.beamMat);
      beam.position.set(...cfg.pos);
      this.beamGroup.add(beam);
    }
    this.scene.add(this.beamGroup);

    // 9. Subtle Heat Shimmer Ribbons hovering over sun-baked highway asphalt & expanded apron
    this.shimmerMat = createHeatShimmerMaterial();
    this.shimmerGroup = new THREE.Group();
    const shimmerSpecs: ReadonlyArray<[number, number, number, number]> = [
      [-34, 1.0, 30.8, 0.0],
      [34, 1.0, 32.2, 0.04],
      [0, 0.9, 20.5, -0.03],
      [-6, 1.0, 35.8, 0.02],
    ];
    const shimmerGeo = new THREE.PlaneGeometry(46, 2.4, 16, 4);
    for (const [sx, sy, sz, rotY] of shimmerSpecs) {
      const ribbon = new THREE.Mesh(shimmerGeo, this.shimmerMat);
      ribbon.position.set(sx, sy, sz);
      ribbon.rotation.y = rotY;
      this.shimmerGroup.add(ribbon);
    }
    this.scene.add(this.shimmerGroup);

    // 10. Subtle Ambient Air Motes across the mega travel plaza grounds
    const dustCount = 220;
    const dustPos = new Float32Array(dustCount * 3);
    const dustSeed = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 116;
      dustPos[i * 3 + 1] = 0.5 + Math.random() * 11.5;
      dustPos[i * 3 + 2] = -30 + Math.random() * 72;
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

    // 10b. Dynamic 3D Rainstorm Streak Curtain (visible only during Rainstorm weather)
    this.rainPositions = new Float32Array(this.rainDropCount * 6);
    for (let i = 0; i < this.rainDropCount; i++) {
      const rx = (Math.random() - 0.5) * 130;
      const ry = Math.random() * 28;
      const rz = -35 + Math.random() * 82;
      this.rainPositions[i * 6] = rx;
      this.rainPositions[i * 6 + 1] = ry;
      this.rainPositions[i * 6 + 2] = rz;
      this.rainPositions[i * 6 + 3] = rx - 0.14;
      this.rainPositions[i * 6 + 4] = ry - 1.15;
      this.rainPositions[i * 6 + 5] = rz + 0.08;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xc2d9ef,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    // 11. Walkable Station Attendant, Counter Clerk, Garage Mechanic, Hired Staff, Walking Drivers & Customers
    this.playerRig = buildCharacterRig(0xc95d22, true, this.textures.contactShadowMap);
    this.scene.add(this.playerRig.group);
    this.clerkRig = buildCharacterRig(0x2a6c7a, false, this.textures.contactShadowMap);
    this.scene.add(this.clerkRig.group);
    this.mechanicRig = buildCharacterRig(0x26384d, true, this.textures.contactShadowMap);
    this.scene.add(this.mechanicRig.group);

    this.staffRigs = {
      attendant: buildCharacterRig(0xd9b329, true, this.textures.contactShadowMap),
      cleaner: buildCharacterRig(0x2e758f, true, this.textures.contactShadowMap),
    };
    this.staffRigs.attendant.group.visible = false;
    this.staffRigs.cleaner.group.visible = false;
    this.scene.add(this.staffRigs.attendant.group, this.staffRigs.cleaner.group);

    this.scene.add(this.walkingDriverGroup);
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

    // Apply initial atmosphere & sync initial actors, facilities + stocked store shelves
    this.applyAtmosphereToScene();
    this.syncVehicleMeshes(0);
    this.syncCharacterMeshes();
    this.syncFacilitiesAndWeather(0);
    this.syncShelfProducts();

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
    } else if (data.interactType === 'store' || data.interactType === 'door_in') {
      this.toggleEnterStore(true);
    } else if (data.interactType === 'restroom') {
      this.triggerServiceRestroom();
    } else if (data.interactType === 'carwash') {
      this.triggerCarWashRun();
    } else if (data.interactType === 'garage') {
      this.triggerGarageRepairRun();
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
    this.stationState.dayNightCycle = this.atmosphere.dayNightCycle;
    this.wasInsideStore = false;
    this.activeCameraPreset = 'overview';
    this.cameraTransitionActive = true;
    this.camGoalPos.set(...CAMERA_PRESETS.overview.pos);
    this.camGoalTarget.set(...CAMERA_PRESETS.overview.target);
    if (this.isSoftwareGl) {
      this.camera.position.copy(this.camGoalPos);
      this.controls.target.copy(this.camGoalTarget);
      this.controls.update();
      this.cameraTransitionActive = false;
    }
    this.applyAtmosphereToScene();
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
    this.stationState.dayNightCycle = this.atmosphere.dayNightCycle;
    this.wasInsideStore = false;
    this.activeCameraPreset = 'overview';
    this.cameraTransitionActive = true;
    this.camGoalPos.set(...CAMERA_PRESETS.overview.pos);
    this.camGoalTarget.set(...CAMERA_PRESETS.overview.target);
    if (this.isSoftwareGl) {
      this.camera.position.copy(this.camGoalPos);
      this.controls.target.copy(this.camGoalTarget);
      this.controls.update();
      this.cameraTransitionActive = false;
    }
    this.applyAtmosphereToScene();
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

  public triggerServiceRestroom(): void {
    if (serviceRestroom(this.stationState)) {
      this.audio.playChime(1.14);
    }
    this.pushStationSnapshot();
  }

  public setTimeOfDay(hour: number): void {
    setTimeOfDay(this.stationState, hour);
    this.applyAtmosphereToScene();
    this.pushStationSnapshot();
  }

  public setDayNightCycle(enabled: boolean): void {
    this.atmosphere.dayNightCycle = enabled;
    setDayNightCycle(this.stationState, enabled);
    this.pushStationSnapshot();
  }

  public toggleDayNight(): void {
    const next = toggleDayNightMode(this.stationState);
    this.applyAtmosphereToScene();
    this.audio.playChime(next === 'day' ? 1.18 : 0.86);
    this.pushStationSnapshot();
  }

  public setWeather(weather: WeatherMode): void {
    setWeatherMode(this.stationState, weather);
    this.applyAtmosphereToScene();
    this.audio.playChime(weather === 'clear' ? 1.15 : 0.88);
    this.pushStationSnapshot();
  }

  public triggerHireStaff(role: StaffRole): void {
    if (hireStaffRole(this.stationState, role)) {
      this.audio.playChime(1.22);
      this.syncCharacterMeshes();
    }
    this.pushStationSnapshot();
  }

  public triggerCarWashRun(): void {
    if (triggerCarWash(this.stationState)) {
      this.audio.playChime(1.1);
    }
    this.pushStationSnapshot();
  }

  public triggerGarageRepairRun(): void {
    if (triggerGarageRepair(this.stationState)) {
      this.audio.playChime(1.06);
    }
    this.pushStationSnapshot();
  }

  private syncShelfProducts(): void {
    const categories: StoreCategory[] = ['snacks', 'oil', 'parts'];
    for (const cat of categories) {
      const slots = this.shelfProductSlots[cat];
      if (!slots || slots.length === 0) continue;
      let stock = 0;
      let maxStock = 0;
      for (const item of this.stationState.storeItems) {
        if (item.category === cat) {
          stock += item.stock;
          maxStock += item.maxStock;
        }
      }
      const ratio = maxStock > 0 ? stock / maxStock : 1;
      // Distribute visible products evenly across all 3 tiers so top, middle & bottom shelves all show real products!
      const tierCount = 3;
      const perTier = Math.max(1, Math.floor(slots.length / tierCount));
      const visiblePerTier =
        stock <= 0 ? 0 : Math.max(2, Math.round(perTier * Math.min(1, ratio * 1.15)));
      for (let i = 0; i < slots.length; i++) {
        const indexInTier = i % perTier;
        slots[i].visible = indexInTier < visiblePerTier;
      }
    }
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
    if (this.isSoftwareGl) {
      this.camera.position.copy(this.camGoalPos);
      this.controls.target.copy(this.camGoalTarget);
      this.controls.update();
      this.cameraTransitionActive = false;
    } else {
      this.cameraTransitionActive = true;
    }
    // If inspecting the store camera preset directly, keep roof open so interior is visible
    this.storeRoofCutawayGroup.visible = !this.stationState.player.insideStore && presetId !== 'store';
    this.pushProjectedLabels();
  }

  private computeOutdoorFollowGoal(px: number, pz: number, outPos: THREE.Vector3): void {
    // Keep camera cleanly north-west of canopy roof when in the north courtyard, blending south near fuel bays
    const southBlend = THREE.MathUtils.clamp((pz + 11.0) / 14.0, 0, 1);
    const offsetX = THREE.MathUtils.lerp(-10.5, -12.0, southBlend);
    const heightY = THREE.MathUtils.lerp(8.2, 11.8, southBlend);
    const offsetZ = THREE.MathUtils.lerp(5.2, 18.0, southBlend);
    outPos.set(px + offsetX, heightY, pz + offsetZ);
  }

  private syncStoreInteriorView(inside: boolean, snapCamera: boolean): void {
    this.wasInsideStore = inside;
    this.storeRoofCutawayGroup.visible = !inside;
    this.storeLight.intensity = inside ? 26.0 : 4.0 + this.currentLampBoost * 16.0;
    if (snapCamera) {
      this.activeCameraPreset = 'follow';
      if (inside) {
        // Positioned cleanly north of the mega canopy roof (z = -11.6) for an unobstructed view of all 3 shelves, cooler & counter
        this.camGoalPos.set(STORE_BOUNDS.doorX, 8.6, -11.6);
        this.camGoalTarget.set(STORE_BOUNDS.doorX, 1.0, -23.5);
      } else {
        this.computeOutdoorFollowGoal(
          this.stationState.player.x,
          this.stationState.player.z,
          this.camGoalPos,
        );
        this.camGoalTarget.set(this.stationState.player.x, 1.35, this.stationState.player.z);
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
    this.stationState.dayNightCycle = next.dayNightCycle;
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
    const dn = computeDayNightState(this.stationState.timeOfDay);

    // Sun direction tracks realistic solar arc across the sky; moon rises opposite it at night
    const cosEl = Math.cos(dn.sunElevation);
    _sunDir
      .set(Math.cos(dn.sunAzimuth) * cosEl, Math.sin(dn.sunElevation), Math.sin(dn.sunAzimuth) * cosEl)
      .normalize();
    _moonDir.set(-_sunDir.x, Math.max(0.32, -_sunDir.y + 0.35), -_sunDir.z).normalize();

    // Directional key light switches smoothly between crisp white sun (day) and cool silver moon (night)
    if (dn.nightFactor < 0.85) {
      this.sunLight.position.copy(_sunDir).multiplyScalar(86);
      const dayIntensity = 0.75 + dn.daylight * 2.25;
      this.sunLight.intensity = THREE.MathUtils.lerp(dayIntensity, 0.45, dn.nightFactor);
      _sunCol
        .copy(NOON_SUN)
        .lerp(GOLDEN_SUN, dn.goldenHour * 0.72)
        .lerp(MOON_LIGHT_COL, dn.nightFactor);
    } else {
      this.sunLight.position.copy(_moonDir).multiplyScalar(86);
      this.sunLight.intensity = 0.48;
      _sunCol.copy(MOON_LIGHT_COL);
    }
    this.sunLight.color.copy(_sunCol);

    // Sky dome gradient: real-world bright clear Noon blue/white -> gentle golden dusk -> starry deep night
    _zenithCol
      .copy(NOON_ZENITH)
      .lerp(GOLDEN_ZENITH, dn.goldenHour)
      .lerp(NIGHT_ZENITH, dn.nightFactor);
    _midCol
      .copy(NOON_MID)
      .lerp(GOLDEN_MID, dn.goldenHour)
      .lerp(NIGHT_MID, dn.nightFactor);
    _horizonCol
      .copy(NOON_HORIZON)
      .lerp(_tmpCol.setHex(zone.horizonColor), 0.3)
      .lerp(GOLDEN_HORIZON, dn.goldenHour)
      .lerp(NIGHT_HORIZON, dn.nightFactor);

    const w = this.stationState.weather;
    this.currentNightFactor = dn.nightFactor;

    // Weather-responsive sky, fog, and wet-surface PBR roughness
    if (w === 'rain') {
      _zenithCol.lerp(_tmpCol.setHex(dn.nightFactor > 0.5 ? 0x0c1320 : 0x4b5c6e), 0.72);
      _midCol.lerp(_tmpCol.setHex(dn.nightFactor > 0.5 ? 0x162133 : 0x6f7f8f), 0.72);
      _horizonCol.lerp(_tmpCol.setHex(dn.nightFactor > 0.5 ? 0x1e2c40 : 0x8d9aa6), 0.75);
    } else if (w === 'dust') {
      _zenithCol.lerp(_tmpCol.setHex(dn.nightFactor > 0.5 ? 0x261d14 : 0xa88459), 0.65);
      _midCol.lerp(_tmpCol.setHex(dn.nightFactor > 0.5 ? 0x3b2c1d : 0xc99c68), 0.75);
      _horizonCol.lerp(_tmpCol.setHex(dn.nightFactor > 0.5 ? 0x4d3a27 : 0xdeb682), 0.85);
    } else if (w === 'fog') {
      _zenithCol.lerp(_tmpCol.setHex(dn.nightFactor > 0.5 ? 0x1a2333 : 0xb8c5cf), 0.78);
      _midCol.lerp(_tmpCol.setHex(dn.nightFactor > 0.5 ? 0x243042 : 0xcdd8e0), 0.82);
      _horizonCol.lerp(_tmpCol.setHex(dn.nightFactor > 0.5 ? 0x2b394d : 0xdbe3e8), 0.9);
    }

    this.skyMat.uniforms.uSunDir.value.copy(_sunDir);
    this.skyMat.uniforms.uMoonDir.value.copy(_moonDir);
    this.skyMat.uniforms.uNightFactor.value = dn.nightFactor;
    this.skyMat.uniforms.uZenithColor.value.copy(_zenithCol);
    this.skyMat.uniforms.uMidColor.value.copy(_midCol);
    this.skyMat.uniforms.uHorizonColor.value.copy(_horizonCol);
    this.skyMat.uniforms.uSunColor.value.copy(NOON_SUN).lerp(GOLDEN_SUN, dn.goldenHour);

    this.fog.color.copy(_horizonCol);
    const weatherFogMult = w === 'fog' ? 3.2 : w === 'dust' ? 2.5 : w === 'rain' ? 1.85 : 1.0;
    const fogFactor = THREE.MathUtils.lerp(0.85, 1.35, dn.nightFactor) * weatherFogMult;
    this.fog.density = zone.fogDensity * this.atmosphere.fogIntensity * fogFactor;
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(_horizonCol);
    }

    // Wet reflective concrete apron & rain-slicked highway during Rainstorm!
    const isRain = w === 'rain';
    this.concreteMat.roughness = isRain ? 0.16 : 0.88;
    this.concreteMat.metalness = isRain ? 0.28 : 0.04;
    if (this.activeZoneBuild) {
      this.activeZoneBuild.highwayMat.roughness = isRain ? 0.14 : 0.9;
      this.activeZoneBuild.highwayMat.metalness = isRain ? 0.34 : 0.04;
    }
    this.rainLines.visible = isRain;

    // Hemisphere ambient fill: crisp natural white daylight at Noon, deep cool blue at Night
    _hemiSkyCol.copy(NOON_HEMI_SKY).lerp(GOLDEN_HORIZON, dn.goldenHour * 0.35).lerp(NIGHT_HEMI_SKY, dn.nightFactor);
    _hemiGroundCol.setHex(zone.terrainColor).lerp(NIGHT_HEMI_GROUND, dn.nightFactor * 0.85);
    this.hemiLight.color.copy(_hemiSkyCol);
    this.hemiLight.groundColor.copy(_hemiGroundCol);
    const weatherDim = w === 'rain' ? 0.72 : w === 'dust' ? 0.84 : w === 'fog' ? 0.82 : 1.0;
    this.hemiLight.intensity = THREE.MathUtils.lerp(1.18, 0.38, dn.nightFactor) * weatherDim;
    this.scene.environmentIntensity = THREE.MathUtils.lerp(isRain ? 0.85 : 0.5, isRain ? 0.38 : 0.14, dn.nightFactor);

    // Volumetric sunbeams only appear softly during Dawn/Sunset golden hour — completely off at bright Noon, Night, or storms
    const beamStrength =
      w === 'clear'
        ? dn.goldenHour * (1 - dn.nightFactor) * 0.24 * Math.min(1.4, this.atmosphere.fogIntensity)
        : 0;
    this.beamGroup.visible = beamStrength > 0.015;
    if (this.beamGroup.visible) {
      _beamQuat.setFromUnitVectors(_beamUp, _sunDir);
      this.beamGroup.children.forEach((child) => {
        child.quaternion.copy(_beamQuat);
      });
      this.beamMat.uniforms.uColor.value.copy(GOLDEN_SUN);
      this.beamMat.uniforms.uIntensity.value = beamStrength;
    }

    // Heat shimmer peaks under clear midday sun and fades out at night or rain
    const shimmerActive = w === 'clear' && this.atmosphere.heatShimmer && dn.daylight > 0.25;
    this.shimmerGroup.visible = shimmerActive;
    this.shimmerMat.uniforms.uStrength.value = shimmerActive ? dn.daylight * 0.72 : 0;

    // Station artificial lamps auto-switch bright at dusk/night or heavy storm/fog!
    const stormLampBoost = w !== 'clear' ? 0.48 : 0;
    const lampBoost = Math.max(0.18, dn.nightFactor * 1.35 + dn.goldenHour * 0.6 + stormLampBoost);
    this.currentLampBoost = lampBoost;

    this.restroomLight.intensity = 1.5 + lampBoost * 22.0;
    this.restroomSconceMat.emissiveIntensity = 0.25 + lampBoost * 2.4;
    this.storeLight.intensity = this.stationState.player.insideStore
      ? 26.0
      : 4.0 + lampBoost * 22.0;

    for (let i = 0; i < this.canopyLights.length; i++) {
      if (i !== 1) {
        this.canopyLights[i].intensity = 3.2 + lampBoost * 36.0;
      }
    }
    for (let i = 0; i < this.bayLightMats.length; i++) {
      if (i !== 1) {
        this.bayLightMats[i].emissiveIntensity = 0.55 + lampBoost * 1.65;
      }
    }

    // Brighten Diner string lights, Garage shop lights, Facility signs & Perimeter Floodlight Masts at night/storms!
    this.dinerBuilt.stringBulbMat.emissiveIntensity = 0.4 + lampBoost * 2.4;
    this.dinerBuilt.signMat.emissiveIntensity = 0.3 + lampBoost * 1.1;
    this.carWashBuilt.signMat.emissiveIntensity = 0.35 + lampBoost * 1.15;
    this.evPlazaBuilt.signMat.emissiveIntensity = 0.35 + lampBoost * 1.15;
    this.garageBuilt.shopTubeMat.emissiveIntensity = 0.4 + lampBoost * 1.8;
    this.garageBuilt.signMat.emissiveIntensity = 0.3 + lampBoost * 1.1;
    this.securityBuilt.atmScreenMat.emissiveIntensity = 0.55 + lampBoost * 1.15;
    for (const mat of this.securityBuilt.floodLampMats) {
      mat.emissiveIntensity = 0.25 + lampBoost * 2.5;
    }
    const poolOpacity = THREE.MathUtils.clamp((lampBoost - 0.35) * 0.24, 0, 0.28);
    for (const pool of this.securityBuilt.floodPools) {
      (pool.material as THREE.MeshBasicMaterial).opacity = poolOpacity;
    }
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
    this.syncShelfProducts();
    this.callbacks.onStationUpdate({
      ...this.stationState,
      player: {
        ...this.stationState.player,
        nearbyPrompt: this.stationState.player.nearbyPrompt
          ? { ...this.stationState.player.nearbyPrompt }
          : null,
      },
      clerk: { ...this.stationState.clerk },
      staff: this.stationState.staff.map((s) => ({ ...s })),
      walkingDrivers: this.stationState.walkingDrivers.map((d) => ({ ...d })),
      tanker: { ...this.stationState.tanker },
      carWash: { ...this.stationState.carWash },
      evStalls: this.stationState.evStalls.map((e) => ({ ...e })),
      garage: { ...this.stationState.garage },
      weighbridge: { ...this.stationState.weighbridge },
      diner: { ...this.stationState.diner },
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

      // Brighten vehicle headlights, taillights & ground beam cones at night or storm/fog!
      const beamAlpha = THREE.MathUtils.clamp(
        this.currentNightFactor * 0.24 + (this.stationState.weather !== 'clear' ? 0.1 : 0),
        0,
        0.28,
      );
      rig.headlightBeamMat.opacity = beamAlpha;
      rig.headlightMat.emissiveIntensity = 0.9 + this.currentLampBoost * 1.85;
      rig.taillightMat.emissiveIntensity = 0.8 + this.currentLampBoost * 1.4;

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

    // 1b. Store Counter Clerk behind Highway Mart checkout counter
    const ck = this.stationState.clerk;
    this.clerkRig.group.position.set(ck.x, 0.26, ck.z);
    this.clerkRig.group.rotation.y = ck.heading;
    animateCharacterRig(this.clerkRig, ck.walkCycle, ck.speed > 0.1, ck.carriedCategory);

    // 1c. Garage Mechanic NPC patrolling the 2-Bay Tire & Mechanic Garage
    const g = this.stationState.garage;
    this.mechanicRig.group.position.set(g.mechanicX, 0.24, g.mechanicZ);
    this.mechanicRig.group.rotation.y = g.mechanicHeading;
    animateCharacterRig(this.mechanicRig, g.mechanicWalkCycle, g.repairActive, null);

    // 1d. Hired Staff NPCs (Forecourt Pump Attendant + Station Cleaner)
    for (const s of this.stationState.staff) {
      const rig = this.staffRigs[s.role];
      rig.group.visible = s.hired;
      if (s.hired) {
        rig.group.position.set(s.x, 0.16, s.z);
        rig.group.rotation.y = s.heading;
        animateCharacterRig(rig, s.walkCycle, s.speed > 0.1, null);
      }
    }

    // 1e. Walking Vehicle Drivers strolling between fuel bays, Mart, Restrooms & Diner
    const liveDriverIds = new Set<string>();
    for (const d of this.stationState.walkingDrivers) {
      liveDriverIds.add(d.id);
      let rig = this.walkingDriverRigs.get(d.id);
      if (!rig) {
        rig = buildCharacterRig(d.shirtHex, false, this.textures.contactShadowMap);
        this.walkingDriverRigs.set(d.id, rig);
        this.walkingDriverGroup.add(rig.group);
      }
      rig.group.position.set(d.x, 0.16, d.z);
      rig.group.rotation.y = d.heading;
      animateCharacterRig(rig, d.walkCycle, d.phase !== 'visiting', null);
    }
    for (const [id, rig] of this.walkingDriverRigs.entries()) {
      if (!liveDriverIds.has(id)) {
        this.walkingDriverGroup.remove(rig.group);
        this.walkingDriverRigs.delete(id);
      }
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

  private syncFacilitiesAndWeather(dt: number): void {
    const beamAlpha = THREE.MathUtils.clamp(
      this.currentNightFactor * 0.22 + (this.stationState.weather !== 'clear' ? 0.1 : 0),
      0,
      0.26,
    );

    // 1. Automatic Car Wash spinning brushes, spray curtains & gliding sedan
    const cw = this.stationState.carWash;
    const isWashing = cw.phase === 'washing';
    const washActive = cw.phase !== 'idle';
    this.carWashBuilt.washCarRig.group.visible = washActive;
    if (washActive) {
      this.carWashBuilt.washCarRig.group.position.set(cw.x, 0.22, cw.z);
      this.carWashBuilt.washCarRig.headlightBeamMat.opacity = beamAlpha * 0.7;
    }
    const spinSpeed = isWashing ? 6.5 : 1.0;
    if (this.carWashBuilt.brushes[0]) this.carWashBuilt.brushes[0].rotation.y += dt * spinSpeed;
    if (this.carWashBuilt.brushes[1]) this.carWashBuilt.brushes[1].rotation.y -= dt * spinSpeed;
    if (this.carWashBuilt.brushes[2]) this.carWashBuilt.brushes[2].rotation.x += dt * spinSpeed * 0.9;
    this.carWashBuilt.sprayCurtains.forEach((mesh, idx) => {
      mesh.visible = isWashing;
      if (isWashing) {
        (mesh.material as THREE.MeshBasicMaterial).opacity =
          0.22 + Math.sin(this.elapsedSec * 9 + idx * 2.1) * 0.12;
      }
    });

    // 2. EV Fast-Charging Solar Plaza (3 stalls + pulsing cyan/emerald charge rings)
    this.stationState.evStalls.forEach((stall, idx) => {
      const rig = this.evPlazaBuilt.evCarRigs[idx];
      const ringMat = this.evPlazaBuilt.ringMats[idx];
      if (rig) {
        rig.group.visible = stall.occupied;
        rig.headlightBeamMat.opacity = stall.occupied ? beamAlpha * 0.45 : 0;
      }
      if (ringMat) {
        const pulse = stall.phase === 'charging' ? 1.5 + Math.sin(this.elapsedSec * 4.5 + idx) * 0.85 : 0.45;
        ringMat.emissiveIntensity = pulse;
        ringMat.emissive.setHex(stall.phase === 'charging' ? 0x2de89d : 0x3ba8f5);
      }
    });

    // 3. Highway Diner gentle grill/tea steam puffs
    this.dinerBuilt.steamPuffs.forEach((puff, idx) => {
      const phase = (this.elapsedSec * 0.65 + idx * 0.25) % 1;
      puff.position.y = 1.95 + phase * 1.45;
      const sc = 0.6 + phase * 1.1;
      puff.scale.setScalar(sc);
      (puff.material as THREE.MeshBasicMaterial).opacity = (1 - phase) * 0.26;
    });

    // 4. 2-Bay Mechanic Garage Hydraulic Lift raising & lowering vehicle
    const g = this.stationState.garage;
    this.garageBuilt.liftCarriage.position.y = 0.2 + g.liftHeight;
    this.garageBuilt.liftedCarRig.group.visible = g.repairActive || g.liftHeight > 0.05;

    // 5. Highway Weighbridge (Truck Scale) vehicle + live LED tonnage display
    const wb = this.stationState.weighbridge;
    const wbVisible = wb.phase !== 'empty';
    this.weighbridgeBuilt.scaleTruckRig.group.visible = wbVisible;
    if (wbVisible) {
      this.weighbridgeBuilt.scaleTruckRig.group.position.set(wb.x, 0.36, wb.z);
      this.weighbridgeBuilt.scaleTruckRig.headlightBeamMat.opacity = beamAlpha;
    }
    this.weighbridgeBuilt.updateTonnage(wb.tonnage, wb.phase === 'weighing');

    // 6. Visible 3D Fuel Tanker Delivery Truck & Transfer Hose
    const tk = this.stationState.tanker;
    const tkVisible = tk.phase !== 'idle';
    this.tankerBuilt.group.visible = tkVisible;
    this.tankerBuilt.hoseMesh.visible = tk.hoseConnected;
    if (tkVisible) {
      const prevX = this.tankerBuilt.group.position.x;
      const prevZ = this.tankerBuilt.group.position.z;
      this.tankerBuilt.group.position.set(tk.x, 0.08, tk.z);
      this.tankerBuilt.group.rotation.y = tk.heading;
      if (tk.phase !== 'pumping' && dt > 0) {
        const distMoved = Math.hypot(tk.x - prevX, tk.z - prevZ);
        if (distMoved > 0.0005 && distMoved < 5) {
          for (const w of this.tankerBuilt.wheels) w.rotation.z -= distMoved * 1.8;
        }
      }
      this.tankerBuilt.headlightMat.emissiveIntensity = 1.1 + this.currentLampBoost * 1.8;
      this.tankerBuilt.taillightMat.emissiveIntensity = 0.9 + this.currentLampBoost * 1.4;
    }

    // 7. CCTV Camera blinking red recording LEDs
    const cctvBlink = Math.sin(this.elapsedSec * 4.2) > 0 ? 2.4 : 0.25;
    for (const ledMat of this.securityBuilt.cctvLedMats) {
      ledMat.emissiveIntensity = cctvBlink;
    }

    // 8. Animate 3D Rainstorm falling drops when weather === 'rain'
    if (this.rainLines.visible && dt > 0) {
      const fallSpeed = 24.0 * dt;
      const windX = -3.2 * dt;
      for (let i = 0; i < this.rainDropCount; i++) {
        const base = i * 6;
        let x = this.rainPositions[base] + windX;
        let y = this.rainPositions[base + 1] - fallSpeed;
        const z = this.rainPositions[base + 2];
        if (y < 0.2) {
          y = 24 + (i % 7);
          x = ((i * 37) % 130) - 65;
        }
        this.rainPositions[base] = x;
        this.rainPositions[base + 1] = y;
        this.rainPositions[base + 3] = x - 0.14;
        this.rainPositions[base + 4] = y - 1.15;
        this.rainPositions[base + 5] = z + 0.08;
      }
      (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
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
      // Gentle slow panoramic orbit across the massive 4-bay rural highway travel plaza
      const angle = this.elapsedSec * 0.07;
      _targetPos.set(-46.0 + Math.sin(angle) * 5.5, 25.0, 56.0 + Math.cos(angle) * 3.5);
      _targetLook.set(2.0, 2.5, -3.5);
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
        // Unobstructed angled diorama view north of the mega canopy showing all 3 shelves, cooler, clerk & customers
        _targetPos.set(STORE_BOUNDS.doorX + (p.x - STORE_BOUNDS.doorX) * 0.25, 8.6, -11.6);
        _targetLook.set(STORE_BOUNDS.doorX + (p.x - STORE_BOUNDS.doorX) * 0.3, 1.0, -23.5);
      } else {
        // Canopy-aware third-person follow camera across the 92x52m forecourt & north courtyard
        this.computeOutdoorFollowGoal(p.x, p.z, _targetPos);
        _targetLook.set(p.x, 1.35, p.z);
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

    // Update dynamic 24-hour day-night sky & station lamps when cycle is advancing
    if (this.stationState.dayNightCycle) {
      this.applyAtmosphereToScene();
    }

    // 2. Sync 3D vehicles, walkable characters, plaza facilities, tanker & weather
    this.syncVehicleMeshes(dt);
    this.syncCharacterMeshes();
    this.syncFacilitiesAndWeather(dt);

    // 3. Animate flickering main pylon signboard & secondary canopy tube, coupled to signHealth & night lamp boost
    const signHealthNorm = THREE.MathUtils.clamp(this.stationState.maintenance.signHealth / 100, 0.15, 1.0);
    const rawFlicker = computeSignFlicker(this.elapsedSec, this.atmosphere.signFlicker);
    // Healthy ballast (>= 90%) stays steady & bright; worn ballast dips harder and dims slightly
    const wearBlend = signHealthNorm >= 0.9 ? 0.12 : 1.0 - (signHealthNorm - 0.15) * 0.65;
    const mainFlicker = THREE.MathUtils.lerp(1.0, rawFlicker, wearBlend) * (0.58 + signHealthNorm * 0.42);
    const lampScale = 0.55 + this.currentLampBoost * 1.15;
    this.pylonSignMat.emissiveIntensity = (0.18 + mainFlicker * 1.15) * lampScale;
    this.pylonNeonMat.emissiveIntensity = (0.28 + mainFlicker * 2.2) * lampScale;
    this.pylonLight.intensity = (1.6 + mainFlicker * 16.0) * this.currentLampBoost;

    if (this.bayLightMats[1]) {
      const bayFlicker = computeSignFlicker(
        this.elapsedSec * 1.37 + 2.4,
        this.atmosphere.signFlicker,
      );
      const baySteady = THREE.MathUtils.lerp(1.0, bayFlicker, wearBlend);
      this.bayLightMats[1].emissiveIntensity = 0.45 + baySteady * (0.55 + this.currentLampBoost * 1.45);
      if (this.canopyLights[1]) {
        this.canopyLights[1].intensity = (2.4 + this.currentLampBoost * 30.0) * (0.68 + baySteady * 0.32);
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
