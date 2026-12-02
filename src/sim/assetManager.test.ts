import test from 'node:test';
import assert from 'node:assert/strict';
import { ScalableAssetManager } from './assetManager';

const instantYield = async () => {
  await Promise.resolve();
};

test('scalable asset manager loads zone manifest in priority order and tracks memory', async () => {
  const loadedOrder: string[] = [];
  const manager = new ScalableAssetManager(64, {
    onAssetReady: (spec) => loadedOrder.push(spec.id),
  });

  const ok = await manager.transitionToZone('mile44', { yieldFn: instantYield, chunkScale: 0 });
  assert.equal(ok, true);

  const snap = manager.getSnapshot();
  assert.equal(snap.isLoading, false);
  assert.equal(snap.progress, 1);
  assert.equal(snap.loadedCount, snap.totalCount);
  assert.ok(snap.memoryUsedMb > 35 && snap.memoryUsedMb <= 64);
  assert.ok(loadedOrder.includes('core_canopy_mesh'));
  assert.ok(loadedOrder.includes('zone_m44_terrain'));
});

test('zone transition reuses shared core assets and evicts outgoing zone assets to honor memory budget', async () => {
  const evicted: string[] = [];
  const manager = new ScalableAssetManager(52, {
    onAssetEvicted: (spec) => evicted.push(spec.id),
  });

  await manager.transitionToZone('mile44', { yieldFn: instantYield, chunkScale: 0 });
  let disposedTerrain = false;
  manager.registerDisposer('zone_m44_terrain', () => {
    disposedTerrain = true;
  });

  await manager.transitionToZone('mile78', { yieldFn: instantYield, chunkScale: 0 });
  const resident = manager.getResidentIds();
  assert.ok(resident.includes('core_canopy_mesh'), 'shared core canopy should remain resident');
  assert.ok(resident.includes('zone_m78_canyon'), 'new zone terrain should be loaded');
  assert.ok(evicted.length > 0, 'outgoing zone assets should be evicted under memory budget');
  assert.equal(disposedTerrain, true, 'disposer callback should run when asset is evicted');
  assert.ok(manager.getMemoryUsedMb() <= 52, 'memory used should stay within budget');
});

test('superseded zone transition cancels cleanly without corrupting final state', async () => {
  const manager = new ScalableAssetManager(64);
  const first = manager.transitionToZone('mile78', {
    yieldFn: () => new Promise((r) => setTimeout(r, 15)),
  });
  const second = manager.transitionToZone('mile112', { yieldFn: instantYield, chunkScale: 0 });

  const [res1, res2] = await Promise.all([first, second]);
  assert.equal(res1, false, 'superseded load should return false');
  assert.equal(res2, true, 'latest load should complete');
  assert.equal(manager.getSnapshot().zoneId, 'mile112');
});
