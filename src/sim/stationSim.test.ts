import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanForecourt,
  computeDayNightState,
  computeSignFlicker,
  createInitialStationState,
  getOutpostHealthScore,
  movePlayerAvatar,
  movePlayerStoreToggle,
  orderFuelTanker,
  pickupStoreShelfItem,
  refuelPlayerTank,
  restockAllShelves,
  restockStoreItem,
  RESTROOM_BOUNDS,
  serveStoreCustomer,
  servicePumps,
  serviceRestroom,
  serviceSignElectrical,
  setDayNightCycle,
  setRefuelMode,
  setTimeOfDay,
  spawnRefuelingVehicle,
  spawnStoreCustomer,
  startRefuelingBay,
  stepStationSimulation,
  STORE_BOUNDS,
  toggleDayNightMode,
} from './stationSim';

test('AUTO refuel mode automatically hooks up and refuels parked vehicle without manual click', () => {
  const state = createInitialStationState('mile44', { gamePhase: 'playing', refuelMode: 'auto' });
  const startCash = state.cash;
  const startDiesel = state.dieselReserve;

  assert.equal(state.vehicles[0]?.phase, 'waiting');

  let completed = false;
  for (let i = 0; i < 220; i++) {
    const res = stepStationSimulation(state, 0.05);
    if (res.completedRefuel) {
      completed = true;
      break;
    }
  }
  assert.equal(completed, true, 'auto mode should refuel parked truck automatically');
  assert.equal(state.vehiclesServed, 1);
  assert.ok(state.cash > startCash + 45, 'cash should increase by fuel sale');
  assert.ok(state.dieselReserve < startDiesel - 40, 'diesel reserve should decrease');
});

test('MANUAL refuel mode waits for explicit pump trigger and awards +$8 manual service tip', () => {
  const state = createInitialStationState('mile44', { gamePhase: 'playing', refuelMode: 'auto' });
  setRefuelMode(state, 'manual');
  assert.equal(state.refuelMode, 'manual');

  // Step 3 seconds without clicking — truck must stay waiting in manual mode
  for (let i = 0; i < 60; i++) {
    stepStationSimulation(state, 0.05);
  }
  assert.equal(state.vehicles[0]?.phase, 'waiting');

  // Manually start refueling Bay 0
  const started = startRefuelingBay(state, 0);
  assert.equal(started, true);
  assert.equal(state.vehicles[0]?.phase, 'refueling');

  let revenue = 0;
  for (let i = 0; i < 200; i++) {
    const res = stepStationSimulation(state, 0.05);
    if (res.completedRefuel) {
      revenue = res.refuelRevenue;
      break;
    }
  }
  const expectedBase = +(44 * state.dieselPrice).toFixed(2);
  assert.ok(revenue >= expectedBase + 7.5, `manual refuel revenue ${revenue} should include +$8 tip`);
  assert.equal(state.vehiclesServed, 1);
});

test('walkable attendant enters Highway Mart through open doorway, grabs shelf item, and serves customer', () => {
  const state = createInitialStationState('mile44', { gamePhase: 'playing', refuelMode: 'auto' });
  assert.equal(state.player.insideStore, false);

  // Walk player straight north through open doorway (x = -11.0 on 3x expanded apron) into store
  for (let i = 0; i < 36; i++) {
    movePlayerAvatar(state, 0, -1, 0.05);
  }
  assert.equal(state.player.insideStore, true, 'walking through open doorway should enter store');

  // Initial store customer uses sequential Customer 1 naming (no regional personal names)
  const initialCustomer = state.customers[0];
  assert.ok(initialCustomer, 'initial store customer should exist');
  assert.equal(initialCustomer.name, 'Customer 1');
  const oilBefore = state.storeItems.find((i) => i.id === initialCustomer.requestedItemId)!.stock;

  const picked = pickupStoreShelfItem(state, initialCustomer.requestedCategory);
  assert.equal(picked, true);
  assert.equal(state.player.carriedItemId, initialCustomer.requestedItemId);
  assert.equal(
    state.storeItems.find((i) => i.id === initialCustomer.requestedItemId)!.stock,
    oilBefore - 1,
  );

  // Hand item to customer
  const cashBefore = state.cash;
  const result = serveStoreCustomer(state, initialCustomer.id, false);
  assert.equal(result.served, true);
  assert.ok(result.earned >= initialCustomer.offerPrice, 'should earn item price plus speed tip');
  assert.equal(state.storeSales, 1);
  assert.equal(state.player.carriedItemId, null);
  assert.equal(state.cash, +(cashBefore + result.earned).toFixed(2));
  assert.equal(initialCustomer.phase, 'served_leaving');

  // Toggle exit store cleanly places player outside doorway
  movePlayerStoreToggle(state, false);
  assert.equal(state.player.insideStore, false);
  assert.equal(state.player.z, STORE_BOUNDS.outsideSpawnZ);
});

test('refueling player tank, restocking shelves, and ordering fuel tanker update resources accurately', () => {
  const state = createInitialStationState('mile44', { gamePhase: 'playing' });
  const beforePlayer = state.playerFuel;
  const beforeReserve = state.petrolReserve;

  const added = refuelPlayerTank(state, 25);
  assert.equal(added, 25);
  assert.equal(state.playerFuel, beforePlayer + 25);
  assert.equal(state.petrolReserve, beforeReserve - 25);

  // Restock single item & restock all
  const tea = state.storeItems.find((i) => i.id === 'masala_tea')!;
  const beforeStock = tea.stock;
  assert.equal(restockStoreItem(state, 'masala_tea'), true);
  assert.equal(tea.stock, Math.min(tea.maxStock, beforeStock + 4));

  assert.equal(restockAllShelves(state), true);
  assert.equal(tea.stock, tea.maxStock);

  // Tanker delivery
  state.petrolReserve = 500;
  state.dieselReserve = 400;
  assert.equal(orderFuelTanker(state), true);
  assert.equal(state.petrolReserve, 1100);
  assert.equal(state.dieselReserve, 1000);
});

test('bay allocation, open-ended continuation, and sign flicker bounds work cleanly', () => {
  const state = createInitialStationState('mile44', { gamePhase: 'playing' });
  assert.equal(spawnRefuelingVehicle(state, 'pickup'), false);
  state.vehicles[0].phase = 'exiting';
  assert.equal(spawnRefuelingVehicle(state, 'pickup'), true);

  // Open-ended outpost watch keeps running past old quota count without abrupt victory cutoff
  state.vehiclesServed = state.shiftQuota;
  const cust = state.customers[0];
  serveStoreCustomer(state, cust.id, true);
  assert.equal(state.gamePhase, 'playing');
  assert.equal(state.endSnapshot, null);

  // Flicker curve bounds
  assert.equal(computeSignFlicker(2.0, false), 1.0);
  for (let t = 0; t < 15; t += 0.13) {
    const v = computeSignFlicker(t, true);
    assert.ok(v >= 0.12 && v <= 1.0, `flicker value ${v} out of range`);
  }
});

test('unattended store customer self-pays from stocked shelf and leaves peacefully', () => {
  const state = createInitialStationState('mile44', { gamePhase: 'playing', refuelMode: 'auto' });
  const cust = state.customers[0];
  assert.ok(cust, 'initial store customer should exist');
  const shelfItem = state.storeItems.find((i) => i.id === cust.requestedItemId)!;
  const startStock = shelfItem.stock;
  const startCash = state.cash;
  const startRep = state.reputation;

  // Prevent vehicle refuel from altering cash during this isolated store test
  state.vehicles = [];
  state.spawnCooldown = 999;
  state.customerSpawnCooldown = 999;

  // Step past customer browse patience without attending them
  for (let i = 0; i < 420; i++) {
    stepStationSimulation(state, 0.05);
    if (cust.phase === 'served_leaving') break;
  }

  assert.equal(cust.phase, 'served_leaving', 'unattended customer should self-pay and leave');
  assert.equal(shelfItem.stock, startStock - 1, 'shelf stock should decrement by 1');
  assert.equal(state.cash, +(startCash + cust.offerPrice).toFixed(2), 'customer should pay exact offerPrice');
  assert.equal(state.storeSales, 1, 'storeSales should increment on self-pay');
  assert.equal(state.reputation, startRep, 'reputation should never be penalized');

  // If shelf is empty, unattended customer leaves empty-handed without reputation loss
  const emptyState = createInitialStationState('mile44', { gamePhase: 'playing', refuelMode: 'auto' });
  emptyState.vehicles = [];
  emptyState.spawnCooldown = 999;
  emptyState.customerSpawnCooldown = 999;
  const c2 = emptyState.customers[0];
  emptyState.storeItems.find((i) => i.id === c2.requestedItemId)!.stock = 0;
  const cashBeforeEmpty = emptyState.cash;

  for (let i = 0; i < 420; i++) {
    stepStationSimulation(emptyState, 0.05);
    if (c2.phase === 'angry_leaving') break;
  }
  assert.equal(c2.phase, 'angry_leaving', 'customer should exit when shelf is empty');
  assert.equal(emptyState.cash, cashBeforeEmpty, 'no payment when shelf was empty');
  assert.equal(emptyState.reputation, emptyState.maxReputation, 'no reputation penalty');
});

test('unattended vehicle in manual mode self-serves peacefully without manual tip', () => {
  const state = createInitialStationState('mile44', { gamePhase: 'playing', refuelMode: 'manual' });
  state.customers = [];
  state.customerSpawnCooldown = 999;
  state.spawnCooldown = 999;
  state.vehicles = [state.vehicles[0]]; // keep only parked truck at bay 0

  const truck = state.vehicles[0];
  let revenue = 0;
  for (let i = 0; i < 600; i++) {
    const res = stepStationSimulation(state, 0.05);
    if (res.completedRefuel) {
      revenue = res.refuelRevenue;
      break;
    }
  }

  const expectedBase = +(truck.fuelRequested * state.dieselPrice).toFixed(2);
  assert.equal(state.vehiclesServed, 1, 'unattended truck should self-serve and complete');
  assert.ok(
    Math.abs(revenue - expectedBase) < 0.25,
    `self-serve revenue ${revenue} should match base price ${expectedBase} without +$8 manual tip`,
  );
  assert.equal(truck.phase, 'exiting', 'truck should head back out to highway after self-serving');
});

test('maintenance actions restore pump, sign, and forecourt condition and raise outpost health score', () => {
  const state = createInitialStationState('mile44', { gamePhase: 'playing' });
  state.maintenance.pumpHealth = 45;
  state.maintenance.signHealth = 40;
  state.maintenance.cleanliness = 35;

  const lowScore = getOutpostHealthScore(state);
  const startCash = state.cash;

  assert.equal(servicePumps(state), true);
  assert.equal(state.maintenance.pumpHealth, 100);
  assert.equal(state.cash, +(startCash - 12).toFixed(2));

  assert.equal(serviceSignElectrical(state), true);
  assert.equal(state.maintenance.signHealth, 100);
  assert.equal(state.cash, +(startCash - 22).toFixed(2));

  assert.equal(cleanForecourt(state), true);
  assert.equal(state.maintenance.cleanliness, 100);
  assert.equal(state.cash, +(startCash - 22).toFixed(2), 'sweeping forecourt should be free');

  const highScore = getOutpostHealthScore(state);
  assert.ok(highScore > lowScore + 35, `outpost health should jump from ${lowScore} to ${highScore}`);
});

test('cars and trucks turn slowly along smooth curves without abrupt heading snaps', () => {
  const state = createInitialStationState('mile44', { gamePhase: 'playing', refuelMode: 'manual' });
  // Initial Bay 1 sedan (veh-2) approaches and turns in slowly
  const sedan = state.vehicles.find((v) => v.id === 'veh-2')!;
  let enteredTurn = false;
  let turnTimeSec = 0;
  let maxHeadingDelta = 0;
  let prevHeading = sedan.heading;

  for (let i = 0; i < 400; i++) {
    stepStationSimulation(state, 0.05);
    if (sedan.phase === 'turning_in') {
      enteredTurn = true;
      turnTimeSec += 0.05;
      maxHeadingDelta = Math.max(maxHeadingDelta, Math.abs(sedan.heading - prevHeading));
    } else if (enteredTurn && sedan.phase === 'waiting') {
      maxHeadingDelta = Math.max(maxHeadingDelta, Math.abs(sedan.heading - prevHeading));
      break;
    }
    prevHeading = sedan.heading;
  }

  assert.equal(enteredTurn, true, 'sedan should enter turning_in phase');
  assert.equal(sedan.phase, 'waiting', 'sedan should smoothly settle into Bay 2');
  assert.ok(turnTimeSec >= 3.8, `sedan turn should be slow (>= 3.8s), got ${turnTimeSec.toFixed(2)}s`);
  assert.ok(
    maxHeadingDelta <= 0.05,
    `sedan heading delta per 50ms tick should stay smooth (<= 0.05 rad), got ${maxHeadingDelta.toFixed(4)}`,
  );

  // Initial Bay 0 truck exits slowly onto highway
  const truck = state.vehicles.find((v) => v.id === 'veh-1')!;
  truck.phase = 'exiting';
  truck.progress = 0;
  let truckExitCurveSec = 0;
  let maxTruckDelta = 0;
  let prevTruckHeading = truck.heading;

  for (let i = 0; i < 300; i++) {
    stepStationSimulation(state, 0.05);
    if (truck.progress <= 1) {
      truckExitCurveSec += 0.05;
      maxTruckDelta = Math.max(maxTruckDelta, Math.abs(truck.heading - prevTruckHeading));
    } else {
      break;
    }
    prevTruckHeading = truck.heading;
  }

  assert.ok(
    truckExitCurveSec >= 5.5,
    `truck exit turn should be slow (>= 5.5s), got ${truckExitCurveSec.toFixed(2)}s`,
  );
  assert.ok(
    maxTruckDelta <= 0.035,
    `truck heading delta per 50ms tick should stay heavy and smooth (<= 0.035 rad), got ${maxTruckDelta.toFixed(4)}`,
  );
});

test('customers use sequential Customer 1, 2, 3 naming and outdoor restroom upkeep + collision work', () => {
  const state = createInitialStationState('mile44', { gamePhase: 'playing' });
  assert.equal(state.customers[0]?.name, 'Customer 1');

  const c2 = spawnStoreCustomer(state);
  const c3 = spawnStoreCustomer(state);
  assert.equal(c2?.name, 'Customer 2');
  assert.equal(c3?.name, 'Customer 3');

  // Outdoor restroom upkeep restores health to 100% and raises overall outpost health
  state.maintenance.restroomHealth = 42;
  const lowScore = getOutpostHealthScore(state);
  const cashBefore = state.cash;
  assert.equal(serviceRestroom(state), true);
  assert.equal(state.maintenance.restroomHealth, 100);
  assert.equal(state.cash, +(cashBefore - 5).toFixed(2));
  assert.ok(getOutpostHealthScore(state) > lowScore + 8);

  // Solid collision keeps attendant outside the outdoor restroom walls
  state.player.x = RESTROOM_BOUNDS.centerX;
  state.player.z = RESTROOM_BOUNDS.maxZ + 0.9;
  for (let i = 0; i < 20; i++) {
    movePlayerAvatar(state, 0, -1, 0.05);
  }
  assert.ok(
    state.player.z >= RESTROOM_BOUNDS.maxZ + 0.35,
    `player z (${state.player.z.toFixed(2)}) should stop cleanly at restroom front wall`,
  );
});

test('dynamic day-night cycle defaults to Night (22:30) and toggles cleanly to Noon Day and back', () => {
  const state = createInitialStationState('mile44', { gamePhase: 'playing' });
  assert.equal(state.timeOfDay, 22.5);
  assert.equal(state.dayNightCycle, true);

  const night = computeDayNightState(state.timeOfDay);
  assert.equal(night.phaseLabel, 'Night');
  assert.equal(night.clockText, '22:30');
  assert.ok(night.nightFactor > 0.95, `Night factor should be > 0.95, got ${night.nightFactor}`);
  assert.equal(night.daylight, 0);

  // One-click toggle switches cleanly from Night (22:30) -> crisp white Noon Day (12:30)
  assert.equal(toggleDayNightMode(state), 'day');
  assert.equal(state.timeOfDay, 12.5);
  const noon = computeDayNightState(state.timeOfDay);
  assert.equal(noon.phaseLabel, 'Noon');
  assert.equal(noon.clockText, '12:30');
  assert.ok(noon.daylight > 0.95, `Noon daylight should be > 0.95, got ${noon.daylight}`);
  assert.equal(noon.nightFactor, 0);

  // Toggling again returns cleanly to Night (22:30)
  assert.equal(toggleDayNightMode(state), 'night');
  assert.equal(state.timeOfDay, 22.5);

  const sunset = computeDayNightState(18.0);
  assert.equal(sunset.phaseLabel, 'Sunset');
  assert.ok(sunset.goldenHour > 0.5, `Sunset goldenHour should be > 0.5, got ${sunset.goldenHour}`);

  // Stepping simulation advances timeOfDay smoothly when dayNightCycle is enabled
  setTimeOfDay(state, 12.5);
  const startTime = state.timeOfDay;
  for (let i = 0; i < 40; i++) {
    stepStationSimulation(state, 0.05);
  }
  assert.ok(state.timeOfDay > startTime, 'timeOfDay should advance while dayNightCycle is enabled');

  // Pausing dynamic cycle holds timeOfDay steady
  setTimeOfDay(state, 22.0);
  setDayNightCycle(state, false);
  for (let i = 0; i < 20; i++) {
    stepStationSimulation(state, 0.05);
  }
  assert.equal(state.timeOfDay, 22.0, 'timeOfDay should stay fixed when dayNightCycle is disabled');
});

test('store counter clerk stands behind counter, fetches shelf product, and serves waiting customer', () => {
  const state = createInitialStationState('mile44', { gamePhase: 'playing', refuelMode: 'auto' });
  // Isolate store clerk behavior from vehicle traffic
  state.vehicles = [];
  state.spawnCooldown = 999;
  state.customerSpawnCooldown = 999;

  assert.ok(state.clerk.z < -16.1, `clerk should stand behind counter (z < -16.1), got ${state.clerk.z}`);
  assert.equal(state.clerk.phase, 'idle');

  const cust = state.customers[0];
  assert.ok(cust, 'initial customer should be waiting at counter');
  const item = state.storeItems.find((i) => i.id === cust.requestedItemId)!;
  const startStock = item.stock;
  const startCash = state.cash;

  let sawFetching = false;
  let sawServing = false;
  for (let i = 0; i < 200; i++) {
    stepStationSimulation(state, 0.05);
    const clerkPhase: string = state.clerk.phase;
    if (clerkPhase === 'fetching') sawFetching = true;
    if (clerkPhase === 'serving') sawServing = true;
    if (cust.phase === 'served_leaving') break;
  }

  assert.equal(sawFetching, true, 'clerk should walk to shelf to fetch requested item');
  assert.equal(sawServing, true, 'clerk should return behind counter to serve customer');
  assert.equal(cust.phase, 'served_leaving', 'customer should leave satisfied after clerk serves them');
  assert.equal(item.stock, startStock - 1, 'shelf stock should decrease by 1');
  assert.equal(state.storeSales, 1, 'storeSales should increment when clerk completes sale');
  assert.equal(state.cash, +(startCash + cust.offerPrice).toFixed(2), 'cash should increase by item price');
});
