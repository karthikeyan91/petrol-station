export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

export type RefuelMode = 'auto' | 'manual';

export type FuelType = 'petrol' | 'diesel';

export type VehicleKind = 'sedan' | 'pickup' | 'truck';

export type VehiclePhase =
  | 'approaching'
  | 'turning_in'
  | 'waiting'
  | 'refueling'
  | 'exiting'
  | 'passing';

export interface SimVehicle {
  id: string;
  kind: VehicleKind;
  label: string;
  fuelType: FuelType;
  colorHex: number;
  accentHex: number;
  bayIndex: number | null; // 0 or 1 for pump bays, null if passing
  phase: VehiclePhase;
  x: number;
  z: number;
  heading: number; // radians
  speed: number;
  fuelRequested: number; // liters
  fuelDelivered: number; // liters
  waitTimer: number;
  maxPatience: number; // seconds before frustrated departure in manual mode
  autoHookupTimer: number; // short beat before auto-pump begins
  wantsAmenity: StoreCategory | null;
  amenityFulfilled: boolean;
  spawnedStoreVisitor: boolean;
  progress: number; // 0..1 along current spline/segment
  laneDir: 1 | -1; // +1 moves +X, -1 moves -X
}

export type StoreCategory = 'snacks' | 'oil' | 'parts';

export interface StoreItem {
  id: string;
  name: string;
  category: StoreCategory;
  price: number;
  stock: number;
  maxStock: number;
  unitLabel: string;
  description: string;
  playerEffect: string;
  staminaBoost?: number;
  pumpSpeedBonus?: number;
  upsellBonus?: number;
}

export type CustomerPhase = 'entering' | 'waiting' | 'served_leaving' | 'angry_leaving';

export interface StoreCustomer {
  id: string;
  name: string;
  shirtHex: number;
  requestedItemId: string;
  requestedItemName: string;
  requestedCategory: StoreCategory;
  offerPrice: number;
  tipPotential: number;
  patience: number; // remaining seconds
  maxPatience: number;
  phase: CustomerPhase;
  slotIndex: number; // 0, 1, or 2 at the store counter
  x: number;
  z: number;
  heading: number;
  walkCycle: number;
}

export interface PlayerAvatarState {
  x: number;
  z: number;
  heading: number;
  speed: number;
  walkCycle: number;
  insideStore: boolean;
  carriedItemId: string | null;
  carriedItemName: string | null;
  carriedCategory: StoreCategory | null;
  nearbyPrompt: NearbyInteractPrompt | null;
  autoWalkTarget: { x: number; z: number } | null;
}

export type ClerkPhase = 'idle' | 'fetching' | 'returning' | 'serving';

export interface CounterClerkState {
  x: number;
  z: number;
  heading: number;
  speed: number;
  walkCycle: number;
  phase: ClerkPhase;
  targetCustomerId: string | null;
  carriedCategory: StoreCategory | null;
  serveTimer: number;
}

export interface NearbyInteractPrompt {
  kind:
    | 'shelf'
    | 'customer'
    | 'bay'
    | 'door_in'
    | 'door_out'
    | 'player_pump'
    | 'repair_pumps'
    | 'repair_sign'
    | 'clean_forecourt'
    | 'clean_restroom';
  label: string;
  sublabel: string;
  targetId: string;
  category?: StoreCategory;
  bayIndex?: number;
}

export interface StationMaintenance {
  pumpHealth: number; // 0..100
  signHealth: number; // 0..100
  cleanliness: number; // 0..100
  restroomHealth: number; // 0..100
}

export type ZoneId = 'mile44' | 'mile78' | 'mile112';

export interface ZoneConfig {
  id: ZoneId;
  name: string;
  highwayMarker: string;
  biomeLabel: string;
  terrainColor: number;
  dustColor: number;
  horizonColor: number;
  sunTint: number;
  fogDensity: number;
  debrisCount: number;
  mesaHeightScale: number;
  estimatedMemoryMb: number;
  assetManifest: AssetSpec[];
}

export interface AssetSpec {
  id: string;
  label: string;
  category: 'terrain' | 'architecture' | 'props' | 'shaders' | 'vehicles';
  sizeMb: number;
  priority: number; // 1 = critical, 2 = high, 3 = background
  chunkCostMs: number;
}

export type WeatherMode = 'clear' | 'rain' | 'dust' | 'fog';

export type StaffRole = 'attendant' | 'cleaner';

export interface HiredStaffState {
  role: StaffRole;
  name: string;
  hired: boolean;
  x: number;
  z: number;
  heading: number;
  speed: number;
  walkCycle: number;
  targetX: number;
  targetZ: number;
  taskLabel: string;
  actionTimer: number;
}

export type WalkingDriverDest = 'mart' | 'restroom' | 'diner';

export interface WalkingDriverState {
  id: string;
  vehicleId: string;
  shirtHex: number;
  destination: WalkingDriverDest;
  phase: 'to_dest' | 'visiting' | 'returning';
  x: number;
  z: number;
  heading: number;
  walkCycle: number;
  originX: number;
  originZ: number;
  destX: number;
  destZ: number;
  visitTimer: number;
}

export type TankerPhase = 'idle' | 'arriving' | 'pumping' | 'departing';

export interface TankerDeliveryState {
  phase: TankerPhase;
  x: number;
  z: number;
  heading: number;
  progress: number;
  hoseConnected: boolean;
  petrolPending: number;
  dieselPending: number;
  deliveriesCompleted: number;
}

export type CarWashPhase = 'idle' | 'entering' | 'washing' | 'exiting';

export interface CarWashState {
  phase: CarWashPhase;
  x: number;
  z: number;
  progress: number;
  carColorHex: number;
  washTimer: number;
  cooldown: number;
  washesCompleted: number;
}

export interface EvStallState {
  stallIndex: number;
  occupied: boolean;
  phase: 'empty' | 'charging' | 'leaving';
  carColorHex: number;
  chargePct: number; // 0..100
  x: number;
  z: number;
  cooldown: number;
  chargesCompleted: number;
}

export interface GarageState {
  repairActive: boolean;
  repairProgress: number; // 0..1
  liftHeight: number; // 0..1.75m
  carColorHex: number;
  cooldown: number;
  repairsCompleted: number;
  mechanicX: number;
  mechanicZ: number;
  mechanicHeading: number;
  mechanicWalkCycle: number;
}

export type WeighbridgePhase = 'empty' | 'arriving' | 'weighing' | 'departing';

export interface WeighbridgeState {
  phase: WeighbridgePhase;
  truckColorHex: number;
  x: number;
  z: number;
  progress: number;
  weighTimer: number;
  tonnage: number; // metric tons (e.g. 28.4)
  cooldown: number;
  trucksWeighed: number;
}

export interface DinerState {
  dinersServed: number;
  activeDiners: number;
}

export type CameraPresetId =
  | 'follow'
  | 'overview'
  | 'pumps'
  | 'sign'
  | 'store'
  | 'restroom'
  | 'highway'
  | 'carwash'
  | 'ev'
  | 'diner'
  | 'garage'
  | 'weighbridge';

export type QualityTier = 'auto' | 'balanced' | 'high';

export interface AtmosphereSettings {
  sunElevation: number; // legacy manual override / derived solar elevation
  fogIntensity: number; // 0.3 to 1.6
  heatShimmer: boolean;
  signFlicker: boolean;
  dayNightCycle: boolean; // dynamic 24h progression
  qualityTier: QualityTier;
}

export interface RunSummarySnapshot {
  shiftNumber: number;
  outcome: 'victory' | 'gameover';
  cashEarned: number;
  bestCash: number;
  vehiclesServed: number;
  storeSales: number;
  reputationLeft: number;
  timeRemaining: number;
  reason: string;
}

export interface StationState {
  gamePhase: GamePhase;
  refuelMode: RefuelMode;
  shiftNumber: number;
  shiftTimeRemaining: number; // seconds
  shiftQuota: number; // total customers (fuel + store) to finish shift
  reputation: number; // 0..5
  maxReputation: number;
  streak: number;
  cash: number;
  bestCash: number;
  playerFuel: number; // 0..100 liters
  playerMaxFuel: number;
  playerStamina: number; // 0..100
  petrolReserve: number; // liters in underground tank
  dieselReserve: number; // liters in underground tank
  maxReserve: number;
  petrolPrice: number;
  dieselPrice: number;
  vehiclesServed: number;
  storeSales: number;
  totalLitersPumped: number;
  timeOfDay: number; // 0..24 hours (dynamic day-night clock)
  dayNightCycle: boolean;
  weather: WeatherMode;
  maintenance: StationMaintenance;
  player: PlayerAvatarState;
  clerk: CounterClerkState;
  staff: HiredStaffState[];
  walkingDrivers: WalkingDriverState[];
  tanker: TankerDeliveryState;
  carWash: CarWashState;
  evStalls: EvStallState[];
  garage: GarageState;
  weighbridge: WeighbridgeState;
  diner: DinerState;
  facilitiesRevenue: number;
  vehicles: SimVehicle[];
  customers: StoreCustomer[];
  storeItems: StoreItem[];
  inventory: Record<string, number>;
  activeZone: ZoneId;
  activeNotice: string | null;
  noticeTimer: number;
  spawnCooldown: number;
  passingCooldown: number;
  customerSpawnCooldown: number;
  nextVehicleSeq: number;
  nextCustomerSeq: number;
  endSnapshot: RunSummarySnapshot | null;
}

export interface AssetLoaderSnapshot {
  zoneId: ZoneId;
  isLoading: boolean;
  progress: number; // 0..1
  currentAssetLabel: string;
  loadedCount: number;
  totalCount: number;
  memoryUsedMb: number;
  memoryBudgetMb: number;
  evictedCount: number;
}

export interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  title: string;
  subtitle: string;
  progress: number; // 0..1 patience or fuel progress
  tone: 'amber' | 'green' | 'red' | 'neutral';
  actionKind?: 'bay' | 'customer' | 'shelf';
  actionId?: string;
}
