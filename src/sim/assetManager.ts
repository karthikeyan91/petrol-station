import type { AssetLoaderSnapshot, AssetSpec, ZoneConfig, ZoneId } from './types';
import { ZONES } from './zones';

interface ResidentAsset {
  spec: AssetSpec;
  refCount: number;
  lastUsedSeq: number;
  dispose?: () => void;
}

export interface AssetManagerHooks {
  onAssetReady?: (spec: AssetSpec, zone: ZoneConfig) => void;
  onAssetEvicted?: (spec: AssetSpec) => void;
  onSnapshot?: (snapshot: AssetLoaderSnapshot) => void;
}

/**
 * Scalable, non-blocking asset streaming & LRU memory manager for highway level transitions.
 * - Reference-counts shared core assets across zones (e.g. canopy, pumps, vehicles) so they aren't reloaded.
 * - Evicts unused zone-specific assets via LRU to honor a strict memory budget.
 * - Loads zone assets asynchronously in priority-ordered time-sliced chunks so UI stays responsive.
 */
export class ScalableAssetManager {
  private readonly memoryBudgetMb: number;
  private readonly resident = new Map<string, ResidentAsset>();
  private readonly hooks: AssetManagerHooks;
  private accessSeq = 0;
  private activeLoadToken = 0;
  private evictedCount = 0;
  private activeZoneId: ZoneId = 'mile44';
  private snapshot: AssetLoaderSnapshot;

  constructor(memoryBudgetMb = 64, hooks: AssetManagerHooks = {}) {
    this.memoryBudgetMb = memoryBudgetMb;
    this.hooks = hooks;
    this.snapshot = {
      zoneId: 'mile44',
      isLoading: false,
      progress: 1,
      currentAssetLabel: 'Ready',
      loadedCount: 0,
      totalCount: 0,
      memoryUsedMb: 0,
      memoryBudgetMb,
      evictedCount: 0,
    };
  }

  public getSnapshot(): AssetLoaderSnapshot {
    return { ...this.snapshot };
  }

  public getMemoryUsedMb(): number {
    let total = 0;
    for (const entry of this.resident.values()) {
      total += entry.spec.sizeMb;
    }
    return +total.toFixed(1);
  }

  public getResidentIds(): string[] {
    return Array.from(this.resident.keys());
  }

  public registerDisposer(assetId: string, dispose: () => void): void {
    const entry = this.resident.get(assetId);
    if (entry) {
      entry.dispose = dispose;
    }
  }

  private emitSnapshot(): void {
    this.snapshot.memoryUsedMb = this.getMemoryUsedMb();
    this.snapshot.evictedCount = this.evictedCount;
    this.hooks.onSnapshot?.(this.getSnapshot());
  }

  /**
   * Release reference counts for assets belonging to the outgoing zone that are not needed
   * by the target zone, then evict unreferenced entries LRU-first when approaching memory cap.
   */
  private releaseOutgoingZone(targetManifest: AssetSpec[]): void {
    const neededIds = new Set(targetManifest.map((a) => a.id));
    for (const [id, entry] of this.resident.entries()) {
      if (!neededIds.has(id)) {
        entry.refCount = 0;
      }
    }
    this.enforceMemoryBudget(0);
  }

  private enforceMemoryBudget(incomingMb: number): void {
    // Always evict zero-ref assets if adding incomingMb would exceed 85% of budget
    const targetLimit = this.memoryBudgetMb * 0.85;
    if (this.getMemoryUsedMb() + incomingMb <= targetLimit) return;

    const evictable = Array.from(this.resident.entries())
      .filter(([, entry]) => entry.refCount <= 0)
      .sort((a, b) => a[1].lastUsedSeq - b[1].lastUsedSeq);

    for (const [id, entry] of evictable) {
      if (this.getMemoryUsedMb() + incomingMb <= targetLimit) break;
      entry.dispose?.();
      this.resident.delete(id);
      this.evictedCount += 1;
      this.hooks.onAssetEvicted?.(entry.spec);
    }
  }

  /**
   * Transitions to a target zone asynchronously using priority-sorted non-blocking chunks.
   * Passing chunkDelayMs = 0 enables instantaneous deterministic testing while still yielding.
   */
  public async transitionToZone(
    zoneId: ZoneId,
    options: { yieldFn?: (ms: number) => Promise<void>; chunkScale?: number } = {},
  ): Promise<boolean> {
    const zone = ZONES[zoneId];
    const token = ++this.activeLoadToken;
    this.activeZoneId = zoneId;

    const sortedManifest = [...zone.assetManifest].sort((a, b) => a.priority - b.priority);
    this.releaseOutgoingZone(sortedManifest);

    const yieldFn =
      options.yieldFn ??
      ((ms: number) =>
        new Promise<void>((resolve) => {
          setTimeout(resolve, ms);
        }));
    const chunkScale = options.chunkScale ?? 1;

    this.snapshot = {
      zoneId,
      isLoading: true,
      progress: 0,
      currentAssetLabel: sortedManifest[0]?.label ?? 'Streaming',
      loadedCount: 0,
      totalCount: sortedManifest.length,
      memoryUsedMb: this.getMemoryUsedMb(),
      memoryBudgetMb: this.memoryBudgetMb,
      evictedCount: this.evictedCount,
    };
    this.emitSnapshot();

    for (let i = 0; i < sortedManifest.length; i++) {
      // Cancel cleanly if a newer zone transition superseded this one
      if (token !== this.activeLoadToken) {
        return false;
      }

      const spec = sortedManifest[i];
      this.snapshot.currentAssetLabel = spec.label;
      this.emitSnapshot();

      const existing = this.resident.get(spec.id);
      if (existing) {
        existing.refCount = 1;
        existing.lastUsedSeq = ++this.accessSeq;
      } else {
        this.enforceMemoryBudget(spec.sizeMb);
        const waitMs = Math.max(0, Math.round(spec.chunkCostMs * chunkScale));
        await yieldFn(waitMs);
        if (token !== this.activeLoadToken) {
          return false;
        }
        this.resident.set(spec.id, {
          spec,
          refCount: 1,
          lastUsedSeq: ++this.accessSeq,
        });
        this.hooks.onAssetReady?.(spec, zone);
      }

      this.snapshot.loadedCount = i + 1;
      this.snapshot.progress = (i + 1) / sortedManifest.length;
      this.emitSnapshot();
    }

    if (token !== this.activeLoadToken) return false;

    this.snapshot.isLoading = false;
    this.snapshot.progress = 1;
    this.snapshot.currentAssetLabel = `${zone.highwayMarker} Ready`;
    this.emitSnapshot();
    return true;
  }

  public disposeAll(): void {
    this.activeLoadToken++;
    for (const entry of this.resident.values()) {
      entry.dispose?.();
    }
    this.resident.clear();
    this.emitSnapshot();
  }
}
