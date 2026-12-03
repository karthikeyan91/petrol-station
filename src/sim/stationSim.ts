import type {
  FuelType,
  GamePhase,
  NearbyInteractPrompt,
  RefuelMode,
  SimVehicle,
  StationState,
  StoreCategory,
  StoreCustomer,
  StoreItem,
  VehicleKind,
  ZoneId,
} from './types';

export const BAY_POSITIONS: ReadonlyArray<{ x: number; z: number }> = [
  { x: -6.2, z: 6.4 }, // Bay 1 (west fuel lane on 3x expanded apron)
  { x: 6.2, z: 6.4 },  // Bay 2 (east fuel lane on 3x expanded apron)
];

export const HIGHWAY_Z_NEAR = 18.8; // Eastbound lane (+X), adjacent to expanded station apron
export const HIGHWAY_Z_FAR = 24.0;  // Westbound lane (-X)

// Store architectural world bounds (Store centered at x = -11.0, z = -15.6, width 14.4, depth 6.8)
export const STORE_BOUNDS = {
  minX: -18.0,
  maxX: -4.0,
  minZ: -18.7,
  maxZ: -12.2, // Front wall plane at z = -12.25
  doorX: -11.0,
  doorHalfW: 1.45,
  insideSpawnX: -11.0,
  insideSpawnZ: -13.8,
  outsideSpawnX: -11.0,
  outsideSpawnZ: -9.8,
} as const;

// Standalone Outdoor Restroom building world bounds (east courtyard at x = 15.5, z = -14.8)
export const RESTROOM_BOUNDS = {
  centerX: 15.5,
  centerZ: -14.8,
  minX: 11.2,
  maxX: 19.8,
  minZ: -17.8,
  maxZ: -11.8,
  frontZ: -10.8,
} as const;

// Interactive physical 3D shelf stations inside the store
export const STORE_SHELVES: ReadonlyArray<{
  category: StoreCategory;
  label: string;
  x: number;
  z: number;
}> = [
  { category: 'snacks', label: 'Coffee & Snacks Rack', x: -15.6, z: -17.8 },
  { category: 'oil', label: 'Engine Oil Shelf', x: -11.0, z: -18.0 },
  { category: 'parts', label: 'Spare Parts Bench', x: -6.4, z: -17.8 },
];

// Customer counter waiting spots inside the store (standing right at the front edge of the checkout counter)
export const COUNTER_SLOTS: ReadonlyArray<{ x: number; z: number }> = [
  { x: -13.0, z: -15.2 },
  { x: -11.0, z: -15.2 },
  { x: -9.0, z: -15.2 },
];

// Counter Clerk home station behind the Highway Mart checkout counter (facing south toward customers)
export const CLERK_HOME = { x: -10.8, z: -16.85 } as const;

export function createInitialStoreItems(): StoreItem[] {
  return [
    {
      id: 'masala_tea',
      name: 'Fresh Brewed Coffee',
      category: 'snacks',
      price: 5,
      stock: 10,
      maxStock: 16,
      unitLabel: 'cup',
      description: 'Hot highway roast brewed fresh at the counter.',
      playerEffect: 'Snack Counter Item · $5',
      staminaBoost: 25,
    },
    {
      id: 'spiced_peanuts',
      name: 'Roasted Spiced Peanuts',
      category: 'snacks',
      price: 6,
      stock: 12,
      maxStock: 18,
      unitLabel: 'pack',
      description: 'Salted groundnuts packed in brown wax paper.',
      playerEffect: 'Snack Counter Item · $6',
      staminaBoost: 20,
    },
    {
      id: 'mineral_water',
      name: 'Chilled Mineral Water',
      category: 'snacks',
      price: 4,
      stock: 14,
      maxStock: 20,
      unitLabel: '1L bottle',
      description: 'Essential relief from the dry highway heat.',
      playerEffect: 'Snack Counter Item · $4',
      staminaBoost: 15,
    },
    {
      id: 'diesel_oil_15w40',
      name: '15W-40 Heavy Diesel Oil',
      category: 'oil',
      price: 22,
      stock: 8,
      maxStock: 14,
      unitLabel: '4L can',
      description: 'High-mileage mineral lubricant for rural freight trucks.',
      playerEffect: 'Engine Oil Shelf · $22',
      upsellBonus: 12,
    },
    {
      id: 'petrol_oil_5w30',
      name: '5W-30 Synthetic Oil',
      category: 'oil',
      price: 19,
      stock: 8,
      maxStock: 14,
      unitLabel: '3L jug',
      description: 'Clean-burn grade for sedans and highway pickups.',
      playerEffect: 'Engine Oil Shelf · $19',
      upsellBonus: 10,
    },
    {
      id: 'radiator_coolant',
      name: 'Desert Grade Coolant',
      category: 'oil',
      price: 14,
      stock: 10,
      maxStock: 16,
      unitLabel: '2L bottle',
      description: 'Prevents boil-overs across sun-baked stretches.',
      playerEffect: 'Engine Oil Shelf · $14',
      upsellBonus: 8,
    },
    {
      id: 'fan_belt',
      name: 'Reinforced V-Fan Belt',
      category: 'parts',
      price: 18,
      stock: 6,
      maxStock: 12,
      unitLabel: 'belt',
      description: 'Ribbed rubber drive belt for aging diesel engines.',
      playerEffect: 'Spare Parts Bench · $18',
      upsellBonus: 14,
    },
    {
      id: 'spark_plugs',
      name: 'Copper Spark Plug Set',
      category: 'parts',
      price: 17,
      stock: 7,
      maxStock: 12,
      unitLabel: '4-pack',
      description: 'Reliable ignition plugs for dusty carbureted cars.',
      playerEffect: 'Spare Parts Bench · $17',
      upsellBonus: 12,
    },
    {
      id: 'halogen_bulb',
      name: 'H4 Dusk Headlamp Bulb',
      category: 'parts',
      price: 12,
      stock: 9,
      maxStock: 14,
      unitLabel: 'bulb',
      description: 'Warm tungsten beam for unlit rural highways.',
      playerEffect: 'Spare Parts Bench · $12',
      upsellBonus: 9,
    },
  ];
}

const VEHICLE_PROFILES: ReadonlyArray<{
  kind: VehicleKind;
  label: string;
  fuelType: FuelType;
  colorHex: number;
  accentHex: number;
  minLiters: number;
  maxLiters: number;
  wantsAmenity: StoreCategory | null;
}> = [
  {
    kind: 'truck',
    label: 'Heavy Freight Rig',
    fuelType: 'diesel',
    colorHex: 0xb64b2a,
    accentHex: 0xe3b14d,
    minLiters: 40,
    maxLiters: 64,
    wantsAmenity: 'oil',
  },
  {
    kind: 'pickup',
    label: 'Farm Utility Pickup',
    fuelType: 'diesel',
    colorHex: 0x4c6252,
    accentHex: 0xc9b58e,
    minLiters: 26,
    maxLiters: 42,
    wantsAmenity: 'parts',
  },
  {
    kind: 'sedan',
    label: 'Highway Touring Sedan',
    fuelType: 'petrol',
    colorHex: 0x9b866d,
    accentHex: 0x3b3530,
    minLiters: 20,
    maxLiters: 36,
    wantsAmenity: 'snacks',
  },
  {
    kind: 'truck',
    label: 'Timber Hauler',
    fuelType: 'diesel',
    colorHex: 0x4b5c73,
    accentHex: 0xd97d36,
    minLiters: 46,
    maxLiters: 68,
    wantsAmenity: 'parts',
  },
  {
    kind: 'sedan',
    label: 'Red Compact Sedan',
    fuelType: 'petrol',
    colorHex: 0x8f392c,
    accentHex: 0xd7cbb8,
    minLiters: 18,
    maxLiters: 32,
    wantsAmenity: 'snacks',
  },
  {
    kind: 'pickup',
    label: 'Utility 4x4 Pickup',
    fuelType: 'petrol',
    colorHex: 0xb88b4a,
    accentHex: 0x2f2a27,
    minLiters: 26,
    maxLiters: 40,
    wantsAmenity: 'oil',
  },
];

const CUSTOMER_SHIRTS = [0xc96432, 0x466b75, 0x8f743b, 0x7a4242, 0x4a694f, 0x5c5373];

export function createInitialStationState(
  activeZone: ZoneId = 'mile44',
  options: {
    gamePhase?: GamePhase;
    refuelMode?: RefuelMode;
    shiftNumber?: number;
    bestCash?: number;
  } = {},
): StationState {
  const shiftNumber = options.shiftNumber ?? 1;
  const refuelMode: RefuelMode = options.refuelMode ?? 'auto';
  const gamePhase: GamePhase = options.gamePhase ?? 'title';
  const storeItems = createInitialStoreItems();

  // Seed one Freight Rig parked at Bay 1 + one Sedan rolling in on the highway
  const parkedTruck: SimVehicle = {
    id: 'veh-1',
    kind: 'truck',
    label: 'Heavy Freight Rig',
    fuelType: 'diesel',
    colorHex: 0xb64b2a,
    accentHex: 0xe3b14d,
    bayIndex: 0,
    phase: 'waiting',
    x: BAY_POSITIONS[0].x,
    z: BAY_POSITIONS[0].z,
    heading: 0,
    speed: 9.5,
    fuelRequested: 44,
    fuelDelivered: 0,
    waitTimer: 0,
    maxPatience: 45,
    autoHookupTimer: 1.0,
    wantsAmenity: 'oil',
    amenityFulfilled: false,
    spawnedStoreVisitor: true,
    progress: 1,
    laneDir: 1,
  };

  const approachingSedan: SimVehicle = {
    id: 'veh-2',
    kind: 'sedan',
    label: 'Highway Touring Sedan',
    fuelType: 'petrol',
    colorHex: 0x8f392c,
    accentHex: 0xd7cbb8,
    bayIndex: 1,
    phase: 'approaching',
    x: -30,
    z: HIGHWAY_Z_NEAR,
    heading: 0,
    speed: 10.2,
    fuelRequested: 28,
    fuelDelivered: 0,
    waitTimer: 0,
    maxPatience: 42,
    autoHookupTimer: 1.0,
    wantsAmenity: 'snacks',
    amenityFulfilled: false,
    spawnedStoreVisitor: false,
    progress: 0,
    laneDir: 1,
  };

  // Seed one initial store customer already inside Highway Mart ("Customer 1")
  const initialOil = storeItems.find((i) => i.id === 'diesel_oil_15w40') ?? storeItems[0];
  const initialCustomer: StoreCustomer = {
    id: 'cust-1',
    name: 'Customer 1',
    shirtHex: CUSTOMER_SHIRTS[0],
    requestedItemId: initialOil.id,
    requestedItemName: initialOil.name,
    requestedCategory: initialOil.category,
    offerPrice: initialOil.price,
    tipPotential: 8,
    patience: 18,
    maxPatience: 18,
    phase: 'waiting',
    slotIndex: 1,
    x: COUNTER_SLOTS[1].x,
    z: COUNTER_SLOTS[1].z,
    heading: Math.PI,
    walkCycle: 0,
  };

  return {
    gamePhase,
    refuelMode,
    shiftNumber,
    shiftTimeRemaining: 180,
    shiftQuota: 6 + (shiftNumber - 1) * 2,
    reputation: 5,
    maxReputation: 5,
    streak: 0,
    cash: 120,
    bestCash: options.bestCash ?? 120,
    playerFuel: 64,
    playerMaxFuel: 100,
    playerStamina: 92,
    petrolReserve: 1200,
    dieselReserve: 1450,
    maxReserve: 2000,
    petrolPrice: 1.48,
    dieselPrice: 1.32,
    vehiclesServed: 0,
    storeSales: 0,
    totalLitersPumped: 0,
    timeOfDay: 22.5, // Start at Night (22:30) with one-click toggle up to bright Noon Day & dynamic 24h cycle
    dayNightCycle: true,
    maintenance: {
      pumpHealth: 88,
      signHealth: 78,
      cleanliness: 82,
      restroomHealth: 80,
    },
    player: {
      x: -11.0,
      z: -6.4,
      heading: 0,
      speed: 0,
      walkCycle: 0,
      insideStore: false,
      carriedItemId: null,
      carriedItemName: null,
      carriedCategory: null,
      nearbyPrompt: null,
      autoWalkTarget: null,
    },
    clerk: {
      x: CLERK_HOME.x,
      z: CLERK_HOME.z,
      heading: 0, // Facing south (+Z) across the counter toward customers
      speed: 0,
      walkCycle: 0,
      phase: 'idle',
      targetCustomerId: null,
      carriedCategory: null,
      serveTimer: 0,
    },
    vehicles: [parkedTruck, approachingSedan],
    customers: [initialCustomer],
    storeItems,
    inventory: {},
    activeZone,
    activeNotice:
      refuelMode === 'auto'
        ? 'Outpost open — pumps run automatically and visitors self-pay. Look after pumps, restrooms, sign & stock!'
        : 'Outpost open (Manual pumps) — tend the bays, maintain equipment & restrooms, or step inside Highway Mart.',
    noticeTimer: 7.0,
    spawnCooldown: 12,
    passingCooldown: 5,
    customerSpawnCooldown: 15,
    nextVehicleSeq: 3,
    nextCustomerSeq: 2,
    endSnapshot: null,
  };
}

export interface DayNightState {
  timeOfDay: number;
  sunElevation: number; // radians (-0.5..1.15)
  sunAzimuth: number;   // radians
  daylight: number;     // 0 (night) .. 1 (bright noon)
  goldenHour: number;   // 0 .. 1 (peaks near sunrise/sunset)
  nightFactor: number;  // 0 (day) .. 1 (deep night)
  phaseLabel: 'Night' | 'Dawn' | 'Morning' | 'Noon' | 'Afternoon' | 'Sunset' | 'Dusk';
  clockText: string;
}

/**
 * Pure deterministic 24-hour solar & atmospheric state calculator.
 * Noon (12:00-13:00) produces crisp high white daylight; sunrise (~06:00) and sunset (~18:00)
 * produce gentle golden transitions; night (20:00-04:30) brings starry moonlight & station lamps.
 */
export function computeDayNightState(rawTimeOfDay: number): DayNightState {
  const timeOfDay = ((rawTimeOfDay % 24) + 24) % 24;
  // Solar arc: sin reaches +1 at 12:00 (noon), 0 at 06:00 & 18:00, -1 at 00:00
  const dayAngle = ((timeOfDay - 6) / 24) * Math.PI * 2;
  const sinAlt = Math.sin(dayAngle);
  const sunElevation = sinAlt * 1.12; // max ~64 deg at noon
  const sunAzimuth = -Math.PI * 0.5 + ((timeOfDay - 6) / 12) * Math.PI;

  const smoothstep = (e0: number, e1: number, x: number): number => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  const daylight = smoothstep(-0.08, 0.34, sinAlt);
  const nightFactor = 1 - smoothstep(-0.22, 0.14, sinAlt);
  const goldenHour = Math.exp(-Math.pow((sinAlt - 0.08) / 0.19, 2));

  let phaseLabel: DayNightState['phaseLabel'] = 'Noon';
  if (timeOfDay < 5.0 || timeOfDay >= 20.2) phaseLabel = 'Night';
  else if (timeOfDay < 7.2) phaseLabel = 'Dawn';
  else if (timeOfDay < 11.0) phaseLabel = 'Morning';
  else if (timeOfDay < 14.5) phaseLabel = 'Noon';
  else if (timeOfDay < 17.2) phaseLabel = 'Afternoon';
  else if (timeOfDay < 19.0) phaseLabel = 'Sunset';
  else phaseLabel = 'Dusk';

  const hrs = Math.floor(timeOfDay);
  const mins = Math.floor((timeOfDay - hrs) * 60);
  const clockText = `${hrs < 10 ? '0' : ''}${hrs}:${mins < 10 ? '0' : ''}${mins}`;

  return {
    timeOfDay,
    sunElevation,
    sunAzimuth,
    daylight,
    goldenHour,
    nightFactor,
    phaseLabel,
    clockText,
  };
}

export function setTimeOfDay(state: StationState, hour: number): void {
  state.timeOfDay = ((hour % 24) + 24) % 24;
}

export function setDayNightCycle(state: StationState, enabled: boolean): void {
  state.dayNightCycle = enabled;
}

/** Toggles instantly between Night (22:30) and crisp bright Noon Day (12:30) */
export function toggleDayNightMode(state: StationState): 'day' | 'night' {
  const dn = computeDayNightState(state.timeOfDay);
  if (dn.nightFactor >= 0.45) {
    state.timeOfDay = 12.5;
    return 'day';
  }
  state.timeOfDay = 22.5;
  return 'night';
}

export function computeSignFlicker(timeSec: number, enabled: boolean): number {
  if (!enabled) return 1.0;
  const cycle = timeSec % 7.5;
  const stutterA =
    cycle > 1.8 && cycle < 2.25
      ? Math.sin(timeSec * 58) * 0.5 + 0.5 > 0.42
        ? 0.92
        : 0.14
      : 1.0;
  const stutterB =
    cycle > 5.3 && cycle < 5.62
      ? Math.cos(timeSec * 73) * 0.5 + 0.5 > 0.52
        ? 0.85
        : 0.18
      : 1.0;
  const hum = 0.94 + 0.06 * Math.sin(timeSec * 23.0 + Math.sin(timeSec * 3.7));
  return Math.max(0.12, Math.min(1.0, hum * stutterA * stutterB));
}

export function setRefuelMode(state: StationState, mode: RefuelMode): void {
  if (state.refuelMode === mode) return;
  state.refuelMode = mode;
  state.activeNotice =
    mode === 'auto'
      ? 'Refueling switched to AUTO — pumps start automatically when vehicles park.'
      : 'Refueling switched to MANUAL — refuel parked bays yourself for +$8 service tips!';
  state.noticeTimer = 5;
}

export function findFreeBayIndex(state: StationState): number | null {
  const occupied = new Set<number>();
  for (const v of state.vehicles) {
    if (v.bayIndex !== null && v.phase !== 'exiting') {
      occupied.add(v.bayIndex);
    }
  }
  for (let i = 0; i < BAY_POSITIONS.length; i++) {
    if (!occupied.has(i)) return i;
  }
  return null;
}

export function findFreeCounterSlot(state: StationState): number | null {
  const used = new Set<number>();
  for (const c of state.customers) {
    if (c.phase === 'entering' || c.phase === 'waiting') {
      used.add(c.slotIndex);
    }
  }
  for (let i = 0; i < COUNTER_SLOTS.length; i++) {
    if (!used.has(i)) return i;
  }
  return null;
}

export function spawnStoreCustomer(
  state: StationState,
  preferredCategory?: StoreCategory | null,
): StoreCustomer | null {
  const slot = findFreeCounterSlot(state);
  if (slot === null) return null;

  const pool = preferredCategory
    ? state.storeItems.filter((i) => i.category === preferredCategory)
    : state.storeItems;
  const chosenPool = pool.length > 0 ? pool : state.storeItems;
  const item = chosenPool[(state.nextCustomerSeq - 1) % chosenPool.length] ?? state.storeItems[0];

  const maxPatience = 16 + ((state.nextCustomerSeq * 3) % 7);

  const custNum = state.nextCustomerSeq++;
  const customer: StoreCustomer = {
    id: `cust-${custNum}`,
    name: `Customer ${custNum}`,
    shirtHex: CUSTOMER_SHIRTS[(custNum - 1) % CUSTOMER_SHIRTS.length],
    requestedItemId: item.id,
    requestedItemName: item.name,
    requestedCategory: item.category,
    offerPrice: item.price,
    tipPotential: 6 + (item.category === 'oil' ? 4 : item.category === 'parts' ? 5 : 2),
    patience: maxPatience,
    maxPatience,
    phase: 'entering',
    slotIndex: slot,
    x: STORE_BOUNDS.doorX + (slot - 1) * 0.6,
    z: STORE_BOUNDS.outsideSpawnZ + 1.2,
    heading: Math.PI,
    walkCycle: 0,
  };

  state.customers.push(customer);
  state.activeNotice = `${customer.name} walked into Highway Mart wanting ${item.name}.`;
  state.noticeTimer = 4.5;
  return customer;
}

export function spawnRefuelingVehicle(state: StationState, forcedKind?: VehicleKind): boolean {
  const freeBay = findFreeBayIndex(state);
  if (freeBay === null) return false;

  const candidates = forcedKind
    ? VEHICLE_PROFILES.filter((p) => p.kind === forcedKind)
    : VEHICLE_PROFILES;
  const profile = candidates[(state.nextVehicleSeq - 1) % candidates.length] ?? VEHICLE_PROFILES[0];
  const literSpan = profile.maxLiters - profile.minLiters;
  const liters = Math.round(
    profile.minLiters + ((state.nextVehicleSeq * 17) % (literSpan + 1)),
  );
  const patienceBase = Math.max(26, 44 - (state.shiftNumber - 1) * 4);

  const veh: SimVehicle = {
    id: `veh-${state.nextVehicleSeq++}`,
    kind: profile.kind,
    label: profile.label,
    fuelType: profile.fuelType,
    colorHex: profile.colorHex,
    accentHex: profile.accentHex,
    bayIndex: freeBay,
    phase: 'approaching',
    x: -74,
    z: HIGHWAY_Z_NEAR,
    heading: 0,
    speed: 11.2,
    fuelRequested: liters,
    fuelDelivered: 0,
    waitTimer: 0,
    maxPatience: patienceBase,
    autoHookupTimer: 1.0,
    wantsAmenity: profile.wantsAmenity,
    amenityFulfilled: false,
    spawnedStoreVisitor: false,
    progress: 0,
    laneDir: 1,
  };

  state.vehicles.push(veh);
  return true;
}

export function spawnPassingVehicle(state: StationState): void {
  const profile = VEHICLE_PROFILES[(state.nextVehicleSeq + 2) % VEHICLE_PROFILES.length];
  const dir: 1 | -1 = state.nextVehicleSeq % 2 === 0 ? -1 : 1;
  const veh: SimVehicle = {
    id: `pass-${state.nextVehicleSeq++}`,
    kind: profile.kind,
    label: profile.label,
    fuelType: profile.fuelType,
    colorHex: profile.colorHex,
    accentHex: profile.accentHex,
    bayIndex: null,
    phase: 'passing',
    x: dir === 1 ? -96 : 96,
    z: dir === 1 ? HIGHWAY_Z_NEAR : HIGHWAY_Z_FAR,
    heading: dir === 1 ? 0 : Math.PI,
    speed: 16.5 + (state.nextVehicleSeq % 4) * 1.4,
    fuelRequested: 0,
    fuelDelivered: 0,
    waitTimer: 0,
    maxPatience: 99,
    autoHookupTimer: 0,
    wantsAmenity: null,
    amenityFulfilled: false,
    spawnedStoreVisitor: true,
    progress: 0,
    laneDir: dir,
  };
  state.vehicles.push(veh);
}

export function startRefuelingBay(state: StationState, bayIndex: number): boolean {
  const veh = state.vehicles.find(
    (v) => v.bayIndex === bayIndex && v.phase === 'waiting',
  );
  if (!veh) return false;

  const reserve = veh.fuelType === 'petrol' ? state.petrolReserve : state.dieselReserve;
  if (reserve <= 1) {
    state.activeNotice = `${veh.fuelType === 'petrol' ? 'Petrol' : 'Diesel'} tank empty — call a fuel tanker!`;
    state.noticeTimer = 5;
    return false;
  }

  veh.phase = 'refueling';
  state.activeNotice = `Pumping ${veh.fuelType} at Bay ${bayIndex + 1} (${veh.label})...`;
  state.noticeTimer = 3.5;
  return true;
}

export function refuelPlayerTank(state: StationState, litersToAdd = 25): number {
  const needed = Math.max(0, state.playerMaxFuel - state.playerFuel);
  if (needed <= 0.1) {
    state.activeNotice = 'Player fuel tank is already full.';
    state.noticeTimer = 3.5;
    return 0;
  }
  const available = Math.min(needed, litersToAdd, state.petrolReserve);
  if (available <= 0.1) {
    state.activeNotice = 'Petrol reserve empty — dispatch a fuel tanker.';
    state.noticeTimer = 4;
    return 0;
  }
  state.playerFuel = Math.min(state.playerMaxFuel, +(state.playerFuel + available).toFixed(1));
  state.petrolReserve = Math.max(0, +(state.petrolReserve - available).toFixed(1));
  state.totalLitersPumped = +(state.totalLitersPumped + available).toFixed(1);
  state.activeNotice = `Refueled player tank (+${Math.round(available)}L petrol).`;
  state.noticeTimer = 3.5;
  return available;
}

export function orderFuelTanker(state: StationState): boolean {
  const cost = 45;
  if (state.cash < cost) {
    state.activeNotice = `Need $${cost} to order a fuel tanker.`;
    state.noticeTimer = 4;
    return false;
  }
  state.cash = +(state.cash - cost).toFixed(2);
  state.petrolReserve = Math.min(state.maxReserve, state.petrolReserve + 600);
  state.dieselReserve = Math.min(state.maxReserve, state.dieselReserve + 600);
  state.activeNotice = 'Tanker delivered +600L Petrol & +600L Diesel.';
  state.noticeTimer = 4.5;
  return true;
}

export function servicePumps(state: StationState): boolean {
  if (state.maintenance.pumpHealth >= 99) {
    state.activeNotice = 'Fuel dispensers are already tuned and calibrated.';
    state.noticeTimer = 3;
    return false;
  }
  const cost = 12;
  if (state.cash < cost) {
    state.activeNotice = `Need $${cost} for pump seals & calibration parts.`;
    state.noticeTimer = 3.5;
    return false;
  }
  state.cash = +(state.cash - cost).toFixed(2);
  state.maintenance.pumpHealth = 100;
  state.activeNotice = 'Serviced & calibrated fuel pumps back to 100% (-$12).';
  state.noticeTimer = 4;
  return true;
}

export function serviceSignElectrical(state: StationState): boolean {
  if (state.maintenance.signHealth >= 99) {
    state.activeNotice = 'Pylon sign ballast and canopy lights are running steady.';
    state.noticeTimer = 3;
    return false;
  }
  const cost = 10;
  if (state.cash < cost) {
    state.activeNotice = `Need $${cost} for neon ballast replacement.`;
    state.noticeTimer = 3.5;
    return false;
  }
  state.cash = +(state.cash - cost).toFixed(2);
  state.maintenance.signHealth = 100;
  state.activeNotice = 'Replaced pylon sign ballast — steady warm neon restored (-$10).';
  state.noticeTimer = 4;
  return true;
}

export function cleanForecourt(state: StationState): boolean {
  if (state.maintenance.cleanliness >= 99) {
    state.activeNotice = 'Forecourt apron and Highway Mart walkway are spotless.';
    state.noticeTimer = 3;
    return false;
  }
  state.maintenance.cleanliness = 100;
  state.activeNotice = 'Swept roadside dust and tidied the forecourt to 100%.';
  state.noticeTimer = 4;
  return true;
}

export function serviceRestroom(state: StationState): boolean {
  if (state.maintenance.restroomHealth >= 99) {
    state.activeNotice = 'Outdoor restrooms are already spotless and stocked.';
    state.noticeTimer = 3;
    return false;
  }
  const cost = 5;
  if (state.cash < cost) {
    state.activeNotice = `Need $${cost} for restroom cleaning & soap supplies.`;
    state.noticeTimer = 3.5;
    return false;
  }
  state.cash = +(state.cash - cost).toFixed(2);
  state.maintenance.restroomHealth = 100;
  state.activeNotice = 'Cleaned outdoor restrooms and restocked soap & towels (-$5).';
  state.noticeTimer = 4;
  return true;
}

export function getOutpostHealthScore(state: StationState): number {
  const totalStock = state.storeItems.reduce((s, i) => s + i.stock, 0);
  const totalMax = state.storeItems.reduce((s, i) => s + i.maxStock, 0);
  const stockPct = totalMax > 0 ? (totalStock / totalMax) * 100 : 100;
  const fuelPct =
    ((state.petrolReserve + state.dieselReserve) / Math.max(1, state.maxReserve * 2)) * 100;
  const avg =
    state.maintenance.pumpHealth * 0.24 +
    state.maintenance.signHealth * 0.18 +
    state.maintenance.cleanliness * 0.18 +
    state.maintenance.restroomHealth * 0.16 +
    stockPct * 0.12 +
    fuelPct * 0.12;
  return Math.round(Math.max(0, Math.min(100, avg)));
}

/**
 * Picks up an item from a physical store shelf into the player's hands so they can provide it to a waiting customer.
 * If itemId is omitted, smartly picks the item requested by a waiting customer in that category (or first stocked item).
 */
export function pickupStoreShelfItem(
  state: StationState,
  category: StoreCategory,
  specificItemId?: string,
): boolean {
  let chosen: StoreItem | undefined;
  if (specificItemId) {
    chosen = state.storeItems.find((i) => i.id === specificItemId && i.stock > 0);
  } else {
    // Prefer an item currently requested by a waiting store customer in this category
    const waitingMatch = state.customers.find(
      (c) =>
        (c.phase === 'waiting' || c.phase === 'entering') &&
        c.requestedCategory === category,
    );
    if (waitingMatch) {
      chosen = state.storeItems.find(
        (i) => i.id === waitingMatch.requestedItemId && i.stock > 0,
      );
    }
    if (!chosen) {
      chosen = state.storeItems.find((i) => i.category === category && i.stock > 0);
    }
  }

  if (!chosen) {
    state.activeNotice = `Shelf out of stock! Restock ${category} items.`;
    state.noticeTimer = 4;
    return false;
  }

  // If already carrying something else, return previous item back to its shelf
  if (state.player.carriedItemId && state.player.carriedItemId !== chosen.id) {
    const prev = state.storeItems.find((i) => i.id === state.player.carriedItemId);
    if (prev && prev.stock < prev.maxStock) {
      prev.stock += 1;
    }
  } else if (state.player.carriedItemId === chosen.id) {
    state.activeNotice = `Already holding ${chosen.name} — bring it to the customer!`;
    state.noticeTimer = 3;
    return true;
  }

  chosen.stock -= 1;
  state.player.carriedItemId = chosen.id;
  state.player.carriedItemName = chosen.name;
  state.player.carriedCategory = chosen.category;
  state.activeNotice = `Picked up ${chosen.name} — hand it to the waiting customer!`;
  state.noticeTimer = 4;
  return true;
}

/**
 * Serves a waiting customer inside the Highway Mart.
 * - If player is carrying the exact item (or matching category), hands it directly!
 * - If player isn't carrying it yet and `autoGrabFromShelf` is true, grabs it from shelf stock seamlessly on click.
 */
export function serveStoreCustomer(
  state: StationState,
  customerId: string,
  autoGrabFromShelf = false,
): { served: boolean; earned: number } {
  const customer = state.customers.find(
    (c) => c.id === customerId && (c.phase === 'waiting' || c.phase === 'entering'),
  );
  if (!customer) return { served: false, earned: 0 };

  const holdingMatch =
    state.player.carriedItemId === customer.requestedItemId ||
    state.player.carriedCategory === customer.requestedCategory;

  if (!holdingMatch) {
    if (autoGrabFromShelf) {
      const grabbed = pickupStoreShelfItem(
        state,
        customer.requestedCategory,
        customer.requestedItemId,
      );
      if (!grabbed) return { served: false, earned: 0 };
    } else {
      state.activeNotice = `${customer.name} wants ${customer.requestedItemName} — grab it from the ${customer.requestedCategory} shelf!`;
      state.noticeTimer = 4;
      return { served: false, earned: 0 };
    }
  }

  // Clear carried item
  state.player.carriedItemId = null;
  state.player.carriedItemName = null;
  state.player.carriedCategory = null;

  // Calculate sale + patience speed tip + streak bonus
  const patienceRatio = customer.patience / Math.max(1, customer.maxPatience);
  const speedTip = Math.round(customer.tipPotential * (0.4 + patienceRatio * 0.6));
  const streakBonus = Math.min(10, state.streak * 2);
  const totalEarn = customer.offerPrice + speedTip + streakBonus;

  state.cash = +(state.cash + totalEarn).toFixed(2);
  state.bestCash = Math.max(state.bestCash, state.cash);
  state.storeSales += 1;
  state.streak += 1;
  state.playerStamina = Math.min(100, state.playerStamina + 6);

  customer.phase = 'served_leaving';
  state.activeNotice = `Provided ${customer.requestedItemName} to ${customer.name} · +$${totalEarn} (incl. $${speedTip} tip)`;
  state.noticeTimer = 4.5;

  checkShiftCompletion(state);
  return { served: true, earned: totalEarn };
}

export function restockStoreItem(state: StationState, itemId: string): boolean {
  const item = state.storeItems.find((i) => i.id === itemId);
  if (!item || item.stock >= item.maxStock) return false;
  const wholesaleCost = Math.max(2, Math.round(item.price * 0.45));
  if (state.cash < wholesaleCost) {
    state.activeNotice = `Need $${wholesaleCost} to restock ${item.name}.`;
    state.noticeTimer = 3.5;
    return false;
  }
  state.cash = +(state.cash - wholesaleCost).toFixed(2);
  item.stock = Math.min(item.maxStock, item.stock + 4);
  state.activeNotice = `Restocked +4 ${item.name} (-$${wholesaleCost}).`;
  state.noticeTimer = 3.5;
  return true;
}

export function restockAllShelves(state: StationState): boolean {
  const cost = 18;
  if (state.cash < cost) {
    state.activeNotice = `Need $${cost} to restock all store shelves.`;
    state.noticeTimer = 3.5;
    return false;
  }
  state.cash = +(state.cash - cost).toFixed(2);
  for (const item of state.storeItems) {
    item.stock = item.maxStock;
  }
  state.activeNotice = 'All store shelves fully restocked (-$18).';
  state.noticeTimer = 4;
  return true;
}

/**
 * Teleports or smoothly walks the player inside the Highway Mart or back to the forecourt.
 */
export function movePlayerStoreToggle(state: StationState, enterStore: boolean): void {
  if (enterStore) {
    state.player.x = STORE_BOUNDS.insideSpawnX;
    state.player.z = STORE_BOUNDS.insideSpawnZ;
    state.player.heading = Math.PI;
    state.player.insideStore = true;
    state.player.autoWalkTarget = null;
    state.activeNotice = 'Inside Highway Mart — grab items from shelves and serve waiting customers!';
    state.noticeTimer = 4.5;
  } else {
    state.player.x = STORE_BOUNDS.outsideSpawnX;
    state.player.z = STORE_BOUNDS.outsideSpawnZ;
    state.player.heading = 0;
    state.player.insideStore = false;
    state.player.autoWalkTarget = null;
    state.activeNotice = 'Back on the forecourt.';
    state.noticeTimer = 2.5;
  }
}

function isInsideStoreInterior(x: number, z: number): boolean {
  return (
    x >= STORE_BOUNDS.minX &&
    x <= STORE_BOUNDS.maxX &&
    z >= STORE_BOUNDS.minZ &&
    z <= STORE_BOUNDS.maxZ
  );
}

/**
 * Moves the walkable attendant character with clean wall collision around the store
 * while keeping the 2.5m doorway completely passable!
 */
export function movePlayerAvatar(
  state: StationState,
  inputX: number,
  inputZ: number,
  dt: number,
): void {
  const p = state.player;
  const moveSpeed = 6.8;

  let dx = inputX;
  let dz = inputZ;

  // Follow click-to-walk target if no WASD pressed
  if (dx === 0 && dz === 0 && p.autoWalkTarget) {
    const tx = p.autoWalkTarget.x - p.x;
    const tz = p.autoWalkTarget.z - p.z;
    const dist = Math.hypot(tx, tz);
    if (dist < 0.35) {
      p.autoWalkTarget = null;
    } else {
      dx = tx / dist;
      dz = tz / dist;
    }
  } else if (dx !== 0 || dz !== 0) {
    p.autoWalkTarget = null;
  }

  const len = Math.hypot(dx, dz);
  if (len > 0.001) {
    const nx = dx / len;
    const nz = dz / len;
    let nextX = Math.max(-26, Math.min(26, p.x + nx * moveSpeed * dt));
    let nextZ = Math.max(STORE_BOUNDS.minZ + 0.45, Math.min(15.0, p.z + nz * moveSpeed * dt));

    // Store wall collision with generous open doorway at x = STORE_BOUNDS.doorX ± doorHalfW
    const wasInside = isInsideStoreInterior(p.x, p.z);
    const frontWallZ = STORE_BOUNDS.maxZ;
    const inDoorwayX = Math.abs(nextX - STORE_BOUNDS.doorX) < STORE_BOUNDS.doorHalfW;

    if (wasInside) {
      nextX = Math.max(STORE_BOUNDS.minX + 0.45, Math.min(STORE_BOUNDS.maxX - 0.45, nextX));
      nextZ = Math.max(STORE_BOUNDS.minZ + 0.45, nextZ);
      if (nextZ > frontWallZ - 0.35 && !inDoorwayX) {
        nextZ = frontWallZ - 0.35;
      }
    } else {
      const inStoreX = nextX > STORE_BOUNDS.minX - 0.35 && nextX < STORE_BOUNDS.maxX + 0.35;
      const enteringZ = nextZ < frontWallZ + 0.35 && nextZ > STORE_BOUNDS.minZ - 0.35;
      if (inStoreX && enteringZ && !inDoorwayX) {
        if (p.z >= frontWallZ + 0.25) {
          nextZ = frontWallZ + 0.35;
        } else if (p.x <= STORE_BOUNDS.minX) {
          nextX = STORE_BOUNDS.minX - 0.35;
        } else if (p.x >= STORE_BOUNDS.maxX) {
          nextX = STORE_BOUNDS.maxX + 0.35;
        }
      }

      // Solid collision around the standalone Outdoor Restroom building
      const inRestroomX =
        nextX > RESTROOM_BOUNDS.minX - 0.4 && nextX < RESTROOM_BOUNDS.maxX + 0.4;
      const inRestroomZ =
        nextZ > RESTROOM_BOUNDS.minZ - 0.4 && nextZ < RESTROOM_BOUNDS.maxZ + 0.4;
      if (inRestroomX && inRestroomZ) {
        if (p.z >= RESTROOM_BOUNDS.maxZ + 0.2) {
          nextZ = RESTROOM_BOUNDS.maxZ + 0.4;
        } else if (p.z <= RESTROOM_BOUNDS.minZ - 0.2) {
          nextZ = RESTROOM_BOUNDS.minZ - 0.4;
        } else if (p.x <= RESTROOM_BOUNDS.minX) {
          nextX = RESTROOM_BOUNDS.minX - 0.4;
        } else {
          nextX = RESTROOM_BOUNDS.maxX + 0.4;
        }
      }
    }

    p.x = nextX;
    p.z = nextZ;
    p.heading = Math.atan2(nx, nz);
    p.speed = moveSpeed;
    p.walkCycle += moveSpeed * dt * 1.9;
  } else {
    p.speed = 0;
  }

  p.insideStore = isInsideStoreInterior(p.x, p.z);
  p.nearbyPrompt = computeNearbyPrompt(state);
}

export function computeNearbyPrompt(state: StationState): NearbyInteractPrompt | null {
  const p = state.player;

  // 1. Check nearby waiting store customers when inside store
  if (p.insideStore) {
    let bestCust: StoreCustomer | null = null;
    let bestDist = 3.0;
    for (const c of state.customers) {
      if (c.phase !== 'waiting' && c.phase !== 'entering') continue;
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (d < bestDist) {
        bestDist = d;
        bestCust = c;
      }
    }
    if (bestCust) {
      const hasMatch =
        p.carriedItemId === bestCust.requestedItemId ||
        p.carriedCategory === bestCust.requestedCategory;
      return {
        kind: 'customer',
        label: hasMatch
          ? `Serve ${bestCust.name} (${bestCust.requestedItemName})`
          : `Serve ${bestCust.name} (Needs ${bestCust.requestedItemName})`,
        sublabel: hasMatch ? 'Press E to hand item' : 'Press E to grab & serve',
        targetId: bestCust.id,
        category: bestCust.requestedCategory,
      };
    }

    // 2. Check nearby physical store shelves
    let bestShelf: (typeof STORE_SHELVES)[number] | null = null;
    let bestShelfDist = 2.6;
    for (const shelf of STORE_SHELVES) {
      const d = Math.hypot(shelf.x - p.x, shelf.z - p.z);
      if (d < bestShelfDist) {
        bestShelfDist = d;
        bestShelf = shelf;
      }
    }
    if (bestShelf) {
      return {
        kind: 'shelf',
        label: `Pick up from ${bestShelf.label}`,
        sublabel: 'Press E to take item',
        targetId: bestShelf.category,
        category: bestShelf.category,
      };
    }

    // 3. Near doorway inside -> Exit
    if (Math.hypot(p.x - STORE_BOUNDS.doorX, p.z - STORE_BOUNDS.maxZ) < 2.2) {
      return {
        kind: 'door_out',
        label: 'Exit to Forecourt',
        sublabel: 'Walk south or press E',
        targetId: 'door_out',
      };
    }
  } else {
    // Outside: check waiting bays (especially in Manual mode)
    for (let i = 0; i < BAY_POSITIONS.length; i++) {
      const bay = BAY_POSITIONS[i];
      const veh = state.vehicles.find((v) => v.bayIndex === i && v.phase === 'waiting');
      if (veh && Math.hypot(p.x - bay.x, p.z - (bay.z - 1.5)) < 4.0) {
        return {
          kind: 'bay',
          label: `Refuel Bay ${i + 1} · ${veh.label}`,
          sublabel: `Press E (${veh.fuelRequested}L ${veh.fuelType})`,
          targetId: veh.id,
          bayIndex: i,
        };
      }
    }

    // Near pump island when pumps need servicing
    if (
      state.maintenance.pumpHealth < 85 &&
      Math.hypot(p.x - 0, p.z - 2.6) < 9.5
    ) {
      return {
        kind: 'repair_pumps',
        label: `Service Fuel Pumps (${Math.round(state.maintenance.pumpHealth)}%)`,
        sublabel: 'Press E ($12 parts)',
        targetId: 'repair_pumps',
      };
    }

    // Near outdoor restroom when it needs cleaning
    if (
      state.maintenance.restroomHealth < 90 &&
      Math.hypot(p.x - RESTROOM_BOUNDS.centerX, p.z - RESTROOM_BOUNDS.frontZ) < 6.0
    ) {
      return {
        kind: 'clean_restroom',
        label: `Clean Outdoor Restrooms (${Math.round(state.maintenance.restroomHealth)}%)`,
        sublabel: 'Press E ($5 supplies)',
        targetId: 'clean_restroom',
      };
    }

    // Near pylon sign when sign electrical needs attention
    if (
      state.maintenance.signHealth < 85 &&
      Math.hypot(p.x - 24.5, p.z - 11.8) < 6.5
    ) {
      return {
        kind: 'repair_sign',
        label: `Fix Pylon Sign Ballast (${Math.round(state.maintenance.signHealth)}%)`,
        sublabel: 'Press E ($10)',
        targetId: 'repair_sign',
      };
    }

    // Near doorway outside -> Enter Store
    if (Math.hypot(p.x - STORE_BOUNDS.doorX, p.z - (STORE_BOUNDS.maxZ + 1.5)) < 3.4) {
      return {
        kind: 'door_in',
        label: 'Enter Highway Mart',
        sublabel: 'Walk north or press E',
        targetId: 'door_in',
      };
    }

    // Forecourt sweep prompt if dusty
    if (state.maintenance.cleanliness < 80) {
      return {
        kind: 'clean_forecourt',
        label: `Sweep Forecourt (${Math.round(state.maintenance.cleanliness)}%)`,
        sublabel: 'Press E to tidy apron',
        targetId: 'clean_forecourt',
      };
    }
  }

  return null;
}

/**
 * Triggers the contextual [E] interaction for the player's current location.
 */
export function triggerContextInteract(state: StationState): { acted: boolean; kind?: string } {
  const prompt = state.player.nearbyPrompt ?? computeNearbyPrompt(state);
  if (!prompt) return { acted: false };

  if (prompt.kind === 'customer') {
    const res = serveStoreCustomer(state, prompt.targetId, true);
    return { acted: res.served, kind: 'customer' };
  }
  if (prompt.kind === 'shelf' && prompt.category) {
    const ok = pickupStoreShelfItem(state, prompt.category);
    return { acted: ok, kind: 'shelf' };
  }
  if (prompt.kind === 'bay' && typeof prompt.bayIndex === 'number') {
    const ok = startRefuelingBay(state, prompt.bayIndex);
    return { acted: ok, kind: 'bay' };
  }
  if (prompt.kind === 'repair_pumps') {
    const ok = servicePumps(state);
    return { acted: ok, kind: 'repair_pumps' };
  }
  if (prompt.kind === 'repair_sign') {
    const ok = serviceSignElectrical(state);
    return { acted: ok, kind: 'repair_sign' };
  }
  if (prompt.kind === 'clean_forecourt') {
    const ok = cleanForecourt(state);
    return { acted: ok, kind: 'clean_forecourt' };
  }
  if (prompt.kind === 'clean_restroom') {
    const ok = serviceRestroom(state);
    return { acted: ok, kind: 'clean_restroom' };
  }
  if (prompt.kind === 'door_in') {
    movePlayerStoreToggle(state, true);
    return { acted: true, kind: 'door_in' };
  }
  if (prompt.kind === 'door_out') {
    movePlayerStoreToggle(state, false);
    return { acted: true, kind: 'door_out' };
  }
  return { acted: false };
}

function checkShiftCompletion(_state: StationState): void {
  // Continuous open-ended rural outpost management — no forced timer fail or game-over cutoff
}

export interface StepResult {
  completedRefuel: boolean;
  refuelRevenue: number;
  activePumping: boolean;
  customerLost: boolean;
  gameEnded: boolean;
}

export function stepStationSimulation(
  state: StationState,
  dt: number,
  moveInput: { x: number; z: number } = { x: 0, z: 0 },
): StepResult {
  const clampedDt = Math.min(Math.max(dt, 0), 0.08);
  let completedRefuel = false;
  let refuelRevenue = 0;
  let activePumping = false;
  let customerLost = false;

  if (state.noticeTimer > 0) {
    state.noticeTimer = Math.max(0, state.noticeTimer - clampedDt);
    if (state.noticeTimer === 0) state.activeNotice = null;
  }

  // On title screen, run light ambient passing traffic only (no shift countdown or reputation loss)
  if (state.gamePhase === 'title') {
    state.passingCooldown -= clampedDt;
    if (state.passingCooldown <= 0) {
      if (state.vehicles.filter((v) => v.phase === 'passing').length < 2) {
        spawnPassingVehicle(state);
      }
      state.passingCooldown = 10;
    }
    const kept: SimVehicle[] = [];
    for (const v of state.vehicles) {
      if (v.phase === 'passing') {
        v.x += v.laneDir * v.speed * clampedDt;
        if (Math.abs(v.x) < 82) kept.push(v);
      } else {
        kept.push(v);
      }
    }
    state.vehicles = kept;
    return { completedRefuel, refuelRevenue, activePumping, customerLost, gameEnded: false };
  }

  if (state.gamePhase !== 'playing') {
    return { completedRefuel, refuelRevenue, activePumping, customerLost, gameEnded: false };
  }

  // 1. Dynamic 24h Day-Night Cycle & Gradual Outpost Upkeep Drift
  if (state.dayNightCycle) {
    state.timeOfDay = (state.timeOfDay + clampedDt * 0.14) % 24;
  }
  state.maintenance.signHealth = Math.max(15, state.maintenance.signHealth - clampedDt * 0.2);
  state.maintenance.cleanliness = Math.max(15, state.maintenance.cleanliness - clampedDt * 0.16);
  state.maintenance.restroomHealth = Math.max(
    15,
    state.maintenance.restroomHealth - clampedDt * 0.15,
  );

  // 2. Move walkable player avatar
  movePlayerAvatar(state, moveInput.x, moveInput.z, clampedDt);
  state.playerStamina = Math.min(100, state.playerStamina + clampedDt * 0.45);

  // 3. Periodic vehicle spawns (escalates with shiftNumber)
  state.spawnCooldown -= clampedDt;
  if (state.spawnCooldown <= 0) {
    const freeBay = findFreeBayIndex(state);
    if (freeBay !== null) {
      spawnRefuelingVehicle(state);
      state.spawnCooldown = Math.max(7, 13 - (state.shiftNumber - 1) * 1.5);
    } else {
      state.spawnCooldown = 4.5;
    }
  }

  // 4. Periodic store customer spawns
  state.customerSpawnCooldown -= clampedDt;
  if (state.customerSpawnCooldown <= 0) {
    const activeCusts = state.customers.filter(
      (c) => c.phase === 'entering' || c.phase === 'waiting',
    ).length;
    if (activeCusts < 3) {
      spawnStoreCustomer(state);
    }
    state.customerSpawnCooldown = Math.max(8, 15 - (state.shiftNumber - 1) * 1.8);
  }

  // 5. Passing highway traffic
  state.passingCooldown -= clampedDt;
  if (state.passingCooldown <= 0) {
    if (state.vehicles.filter((v) => v.phase === 'passing').length < 2) {
      spawnPassingVehicle(state);
    }
    state.passingCooldown = 11 + (state.nextVehicleSeq % 4) * 2.5;
  }

  // 6. Step Vehicles (supporting both AUTO refueling and MANUAL refueling with peaceful self-serve fallback!)
  const manualSpeedMult = state.refuelMode === 'manual' ? 1.35 : 1.0;
  const pumpHealthMult = 0.55 + (state.maintenance.pumpHealth / 100) * 0.45;
  const litersPerSec = 15 * manualSpeedMult * pumpHealthMult;
  const remainingVehicles: SimVehicle[] = [];

  for (const v of state.vehicles) {
    if (v.phase === 'passing') {
      v.x += v.laneDir * v.speed * clampedDt;
      if (Math.abs(v.x) < 82) remainingVehicles.push(v);
      continue;
    }

    const bay = v.bayIndex !== null ? BAY_POSITIONS[v.bayIndex] : BAY_POSITIONS[0];

    if (v.phase === 'approaching') {
      const turnX = bay.x - 22.0;
      // Gently decelerate as vehicle nears the expanded station turn-off
      const distToTurn = Math.max(0, turnX - v.x);
      const approachSpeed =
        distToTurn < 12 ? v.speed * (0.55 + 0.45 * (distToTurn / 12)) : v.speed;
      v.x += approachSpeed * clampedDt;
      v.z = HIGHWAY_Z_NEAR;
      v.heading = steerHeadingToward(v.heading, 0, getVehicleTurnRate(v.kind) * clampedDt);
      if (v.x >= turnX) {
        v.x = turnX;
        v.phase = 'turning_in';
        v.progress = 0;
      }
      remainingVehicles.push(v);
    } else if (v.phase === 'turning_in') {
      const turnSpeed = v.kind === 'truck' ? 0.15 : v.kind === 'pickup' ? 0.19 : 0.22;
      v.progress = Math.min(1, v.progress + clampedDt * turnSpeed);
      const t = v.progress;
      // Smooth deceleration curve along a wide C1-continuous cubic Bezier S-curve into the bay
      const u = 0.35 * t + 0.65 * (t * t * (3 - 2 * t));
      const startX = bay.x - 22.0;
      const prevX = v.x;
      const prevZ = v.z;
      v.x = evalCubicBezier(startX, bay.x - 10.5, bay.x - 11.5, bay.x, u);
      v.z = evalCubicBezier(HIGHWAY_Z_NEAR, HIGHWAY_Z_NEAR, bay.z, bay.z, u);
      const dx = v.x - prevX;
      const dz = v.z - prevZ;
      if (dx * dx + dz * dz > 1e-7) {
        const desiredHeading = Math.atan2(-dz, dx);
        v.heading = steerHeadingToward(
          v.heading,
          desiredHeading,
          getVehicleTurnRate(v.kind) * clampedDt,
        );
      }
      if (v.progress >= 1) {
        v.x = bay.x;
        v.z = bay.z;
        v.heading = steerHeadingToward(v.heading, 0, getVehicleTurnRate(v.kind) * clampedDt);
        // Settle final few degrees cleanly into bay alignment before stopping
        if (Math.abs(v.heading) < 0.04) {
          v.heading = 0;
          v.phase = 'waiting';
          v.waitTimer = 0;
          v.autoHookupTimer = 1.1;

          // Driver may also walk into the Highway Mart if a slot is open!
          if (!v.spawnedStoreVisitor) {
            v.spawnedStoreVisitor = true;
            const activeCusts = state.customers.filter(
              (c) => c.phase === 'entering' || c.phase === 'waiting',
            ).length;
            if (activeCusts < 3) {
              spawnStoreCustomer(state, v.wantsAmenity);
            }
          }
        }
      }
      remainingVehicles.push(v);
    } else if (v.phase === 'waiting') {
      v.waitTimer += clampedDt;
      const reserve = v.fuelType === 'petrol' ? state.petrolReserve : state.dieselReserve;
      if (state.refuelMode === 'auto') {
        v.autoHookupTimer -= clampedDt;
        if (v.autoHookupTimer <= 0) {
          if (reserve > 1) {
            v.phase = 'refueling';
          } else if (v.waitTimer >= v.maxPatience) {
            state.activeNotice = `${v.label} rolled on — ${v.fuelType} tank is dry. Order a fuel tanker!`;
            state.noticeTimer = 5;
            v.phase = 'exiting';
            v.progress = 0;
          }
        }
      } else {
        // Manual mode: if left unattended, driver self-serves peacefully (no penalty, no manual tip)
        if (v.waitTimer >= Math.min(18, v.maxPatience)) {
          if (reserve > 1) {
            v.phase = 'refueling';
            v.amenityFulfilled = true; // marks self-served so no extra attendant tip is added
            state.activeNotice = `${v.label} started self-service fueling at Bay ${(v.bayIndex ?? 0) + 1}.`;
            state.noticeTimer = 4;
          } else {
            state.activeNotice = `${v.label} rolled on — ${v.fuelType} reserve needs a tanker!`;
            state.noticeTimer = 4.5;
            v.phase = 'exiting';
            v.progress = 0;
          }
        }
      }
      remainingVehicles.push(v);
    } else if (v.phase === 'refueling') {
      activePumping = true;
      const reserveKey = v.fuelType === 'petrol' ? 'petrolReserve' : 'dieselReserve';
      const remainingNeed = Math.max(0, v.fuelRequested - v.fuelDelivered);
      const pumpStep = Math.min(remainingNeed, litersPerSec * clampedDt, state[reserveKey]);

      v.fuelDelivered += pumpStep;
      state[reserveKey] = Math.max(0, state[reserveKey] - pumpStep);
      state.totalLitersPumped += pumpStep;
      // Gradual pump wear & forecourt dust from heavy traffic
      state.maintenance.pumpHealth = Math.max(15, state.maintenance.pumpHealth - pumpStep * 0.08);
      state.maintenance.cleanliness = Math.max(15, state.maintenance.cleanliness - pumpStep * 0.04);

      if (v.fuelDelivered >= v.fuelRequested - 0.05 || state[reserveKey] <= 0.05) {
        const unitPrice = v.fuelType === 'petrol' ? state.petrolPrice : state.dieselPrice;
        const fuelSale = +(v.fuelDelivered * unitPrice).toFixed(2);
        const attendedManually = state.refuelMode === 'manual' && !v.amenityFulfilled;
        const manualTip = attendedManually ? 8 : 0;
        const totalEarn = +(fuelSale + manualTip).toFixed(2);

        state.cash = +(state.cash + totalEarn).toFixed(2);
        state.bestCash = Math.max(state.bestCash, state.cash);
        state.vehiclesServed += 1;
        state.streak += 1;
        completedRefuel = true;
        refuelRevenue = totalEarn;

        state.activeNotice =
          manualTip > 0
            ? `Refueled ${v.label} (${Math.round(v.fuelDelivered)}L) · +$${Math.round(totalEarn)} (+$8 tip)`
            : `${v.label} fueled (${Math.round(v.fuelDelivered)}L), paid $${Math.round(totalEarn)}, and headed out.`;
        state.noticeTimer = 4;

        v.phase = 'exiting';
        v.progress = 0;
      }
      remainingVehicles.push(v);
    } else if (v.phase === 'exiting') {
      const exitTurnSpeed = v.kind === 'truck' ? 0.14 : v.kind === 'pickup' ? 0.18 : 0.2;
      v.progress += clampedDt * exitTurnSpeed;
      const prevX = v.x;
      const prevZ = v.z;
      if (v.progress <= 1) {
        const t = v.progress;
        // Ease-in acceleration pulling slowly out of the pump bay onto the highway
        const u = 0.25 * t + 0.75 * (t * t * (3 - 2 * t));
        v.x = evalCubicBezier(bay.x, bay.x + 11.0, bay.x + 13.5, bay.x + 24.0, u);
        v.z = evalCubicBezier(bay.z, bay.z, HIGHWAY_Z_NEAR, HIGHWAY_Z_NEAR, u);
        const dx = v.x - prevX;
        const dz = v.z - prevZ;
        if (dx * dx + dz * dz > 1e-7) {
          const desiredHeading = Math.atan2(-dz, dx);
          v.heading = steerHeadingToward(
            v.heading,
            desiredHeading,
            getVehicleTurnRate(v.kind) * clampedDt,
          );
        }
      } else {
        const ramp = Math.min(1, (v.progress - 1) * 1.4);
        const cruiseSpeed = (v.kind === 'truck' ? 11.2 : 13.8) * (0.55 + 0.45 * ramp);
        v.x += cruiseSpeed * clampedDt;
        v.z = HIGHWAY_Z_NEAR;
        v.heading = steerHeadingToward(v.heading, 0, getVehicleTurnRate(v.kind) * clampedDt);
      }
      if (v.x < 98) remainingVehicles.push(v);
    }
  }
  state.vehicles = remainingVehicles;

  // 7. Step Walk-In Store Customers
  const remainingCustomers: StoreCustomer[] = [];
  const custWalkSpeed = 3.2;

  for (const c of state.customers) {
    const slot = COUNTER_SLOTS[c.slotIndex] ?? COUNTER_SLOTS[1];

    if (c.phase === 'entering') {
      // Walk through doorway (doorX, maxZ) first, then to counter slot
      const targetX = c.z > STORE_BOUNDS.maxZ ? STORE_BOUNDS.doorX : slot.x;
      const targetZ = c.z > STORE_BOUNDS.maxZ ? STORE_BOUNDS.maxZ - 0.6 : slot.z;
      const dx = targetX - c.x;
      const dz = targetZ - c.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.25 && c.z <= STORE_BOUNDS.maxZ) {
        c.x = slot.x;
        c.z = slot.z;
        c.heading = Math.PI; // face shelves/attendant
        c.phase = 'waiting';
      } else {
        const step = Math.min(dist, custWalkSpeed * clampedDt);
        c.x += (dx / Math.max(dist, 0.001)) * step;
        c.z += (dz / Math.max(dist, 0.001)) * step;
        c.heading = Math.atan2(dx, dz);
        c.walkCycle += step * 2.4;
      }
      remainingCustomers.push(c);
    } else if (c.phase === 'waiting') {
      c.patience = Math.max(0, c.patience - clampedDt);
      if (c.patience <= 0) {
        // Customer self-serves from the shelf, pays at the counter, and leaves peacefully if in stock!
        const shelfItem = state.storeItems.find((i) => i.id === c.requestedItemId);
        if (shelfItem && shelfItem.stock > 0) {
          shelfItem.stock -= 1;
          state.cash = +(state.cash + c.offerPrice).toFixed(2);
          state.bestCash = Math.max(state.bestCash, state.cash);
          state.storeSales += 1;
          c.phase = 'served_leaving';
          state.activeNotice = `${c.name} grabbed ${c.requestedItemName}, left $${c.offerPrice} at the counter, and headed out.`;
          state.noticeTimer = 4.5;
        } else {
          // Only leaves empty-handed if the shelf wasn't restocked
          c.phase = 'angry_leaving';
          state.activeNotice = `${c.name} checked for ${c.requestedItemName} — shelf is empty! Restock Highway Mart.`;
          state.noticeTimer = 5;
        }
      }
      remainingCustomers.push(c);
    } else {
      // served_leaving or angry_leaving: walk out the open doorway toward forecourt
      const exitX = c.z < STORE_BOUNDS.maxZ + 0.5 ? STORE_BOUNDS.doorX : STORE_BOUNDS.doorX + 6;
      const exitZ = c.z < STORE_BOUNDS.maxZ + 0.5 ? STORE_BOUNDS.maxZ + 1.5 : 3.0;
      const dx = exitX - c.x;
      const dz = exitZ - c.z;
      const dist = Math.hypot(dx, dz);
      const step = Math.min(dist, custWalkSpeed * 1.15 * clampedDt);
      c.x += (dx / Math.max(dist, 0.001)) * step;
      c.z += (dz / Math.max(dist, 0.001)) * step;
      c.heading = Math.atan2(dx, dz);
      c.walkCycle += step * 2.4;
      if (c.z < 1.2) {
        remainingCustomers.push(c);
      }
    }
  }
  state.customers = remainingCustomers;

  // 8. Step Store Counter Clerk behind the checkout counter (fetches products from shelves & serves customers)
  const clerk = state.clerk;
  const clerkWalkSpeed = 2.85;
  clerk.speed = 0;

  // Validate current target customer is still waiting and item is in stock
  let targetCust = clerk.targetCustomerId
    ? state.customers.find((c) => c.id === clerk.targetCustomerId && c.phase === 'waiting') ?? null
    : null;
  if (targetCust) {
    const item = state.storeItems.find((i) => i.id === targetCust!.requestedItemId);
    if (!item || item.stock <= 0) {
      targetCust = null;
    }
  }
  if (!targetCust && clerk.phase !== 'idle') {
    clerk.phase = 'idle';
    clerk.targetCustomerId = null;
    clerk.carriedCategory = null;
    clerk.serveTimer = 0;
  }

  if (clerk.phase === 'idle') {
    // Pick the first waiting customer whose requested item is stocked on the shelves
    const nextCust = state.customers.find((c) => {
      if (c.phase !== 'waiting') return false;
      const item = state.storeItems.find((i) => i.id === c.requestedItemId);
      return Boolean(item && item.stock > 0);
    });
    if (nextCust) {
      clerk.targetCustomerId = nextCust.id;
      clerk.phase = 'fetching';
      clerk.carriedCategory = null;
      clerk.serveTimer = 0;
    } else {
      // Stroll back to home register position behind counter and face south
      const dx = CLERK_HOME.x - clerk.x;
      const dz = CLERK_HOME.z - clerk.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.08) {
        const step = Math.min(dist, clerkWalkSpeed * clampedDt);
        clerk.x += (dx / dist) * step;
        clerk.z += (dz / dist) * step;
        clerk.heading = Math.atan2(dx, dz);
        clerk.speed = clerkWalkSpeed;
        clerk.walkCycle += step * 2.5;
      } else {
        clerk.x = CLERK_HOME.x;
        clerk.z = CLERK_HOME.z;
        clerk.heading = steerHeadingToward(clerk.heading, 0, 5.0 * clampedDt);
      }
    }
  } else if (clerk.phase === 'fetching' && targetCust) {
    const shelf = STORE_SHELVES.find((s) => s.category === targetCust!.requestedCategory) ?? STORE_SHELVES[1];
    const destX = shelf.x;
    const destZ = -17.3;
    const dx = destX - clerk.x;
    const dz = destZ - clerk.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.22) {
      clerk.x = destX;
      clerk.z = destZ;
      clerk.heading = Math.PI; // briefly face shelf while grabbing product
      clerk.carriedCategory = targetCust.requestedCategory;
      clerk.phase = 'returning';
    } else {
      const step = Math.min(dist, clerkWalkSpeed * clampedDt);
      clerk.x += (dx / dist) * step;
      clerk.z += (dz / dist) * step;
      clerk.heading = Math.atan2(dx, dz);
      clerk.speed = clerkWalkSpeed;
      clerk.walkCycle += step * 2.5;
    }
  } else if (clerk.phase === 'returning' && targetCust) {
    // Walk right behind the counter directly across from the customer
    const destX = Math.max(-13.0, Math.min(-9.0, targetCust.x));
    const destZ = CLERK_HOME.z;
    const dx = destX - clerk.x;
    const dz = destZ - clerk.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.16) {
      clerk.x = destX;
      clerk.z = destZ;
      clerk.heading = 0; // face south across the counter at the customer
      clerk.phase = 'serving';
      clerk.serveTimer = 1.65;
    } else {
      const step = Math.min(dist, clerkWalkSpeed * clampedDt);
      clerk.x += (dx / dist) * step;
      clerk.z += (dz / dist) * step;
      clerk.heading = Math.atan2(dx, dz);
      clerk.speed = clerkWalkSpeed;
      clerk.walkCycle += step * 2.5;
    }
  } else if (clerk.phase === 'serving' && targetCust) {
    clerk.heading = steerHeadingToward(clerk.heading, 0, 6.0 * clampedDt);
    clerk.serveTimer -= clampedDt;
    if (clerk.serveTimer <= 0) {
      const shelfItem = state.storeItems.find((i) => i.id === targetCust!.requestedItemId);
      if (shelfItem && shelfItem.stock > 0) {
        shelfItem.stock -= 1;
        state.cash = +(state.cash + targetCust.offerPrice).toFixed(2);
        state.bestCash = Math.max(state.bestCash, state.cash);
        state.storeSales += 1;
        targetCust.phase = 'served_leaving';
        state.activeNotice = `Counter clerk served ${targetCust.name} (${targetCust.requestedItemName}) · +$${targetCust.offerPrice}`;
        state.noticeTimer = 4.5;
      }
      clerk.phase = 'idle';
      clerk.targetCustomerId = null;
      clerk.carriedCategory = null;
      clerk.serveTimer = 0;
    }
  }

  const phaseAfter = state.gamePhase as GamePhase;
  const gameEnded = phaseAfter === 'victory' || phaseAfter === 'gameover';
  return { completedRefuel, refuelRevenue, activePumping, customerLost, gameEnded };
}

function evalCubicBezier(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const mt = 1 - t;
  return (
    mt * mt * mt * p0 +
    3 * mt * mt * t * p1 +
    3 * mt * t * t * p2 +
    t * t * t * p3
  );
}

function getVehicleTurnRate(kind: VehicleKind): number {
  if (kind === 'truck') return 0.55; // rad/s — heavy, slow wide-body steering
  if (kind === 'pickup') return 0.72;
  return 0.85; // sedans still turn smoothly and unhurriedly
}

function steerHeadingToward(current: number, target: number, maxStep: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (Math.abs(diff) <= maxStep) return target;
  return current + Math.sign(diff) * maxStep;
}
