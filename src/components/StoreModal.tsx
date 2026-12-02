import { useState } from 'react';
import {
  Coffee,
  Droplets,
  HandHelping,
  Package,
  RefreshCw,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import type { StationState, StoreCategory } from '../sim/types';

interface StoreModalProps {
  isOpen: boolean;
  station: StationState;
  onClose: () => void;
  onServeCustomer: (customerId: string) => void;
  onPickupShelfItem: (category: StoreCategory, itemId: string) => void;
  onRestockItem: (itemId: string) => void;
  onRestockAll: () => void;
}

const CATEGORY_TABS: ReadonlyArray<{ id: 'all' | StoreCategory; label: string }> = [
  { id: 'all', label: 'All Shelves' },
  { id: 'snacks', label: 'Snacks & Chai' },
  { id: 'oil', label: 'Engine Oil' },
  { id: 'parts', label: 'Spare Parts' },
];

export function StoreModal({
  isOpen,
  station,
  onClose,
  onServeCustomer,
  onPickupShelfItem,
  onRestockItem,
  onRestockAll,
}: StoreModalProps) {
  const [category, setCategory] = useState<'all' | StoreCategory>('all');

  if (!isOpen) return null;

  const waitingCustomers = station.customers.filter(
    (c) => c.phase === 'waiting' || c.phase === 'entering',
  );

  const filteredItems =
    category === 'all'
      ? station.storeItems
      : station.storeItems.filter((item) => item.category === category);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[rgba(10,7,5,0.72)] pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Highway Mart Counter & Stockroom"
    >
      <div className="w-full max-w-3xl max-h-[85vh] flex flex-col bg-[#1b1511] border border-[#543d2c] rounded-lg shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#3a2a1f] bg-[#221a15]">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-[#f6e8d5] leading-none">
              Highway Mart Counter & Stockroom
            </h2>
            <p className="mt-1 text-xs text-[#bfa58c]">
              Keep shelves stocked so passing travelers can self-pay anytime, or hand over items personally for an extra tip.
            </p>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <div className="text-right">
              <div className="text-[11px] text-[#a88d73]">Cash</div>
              <div className="font-mono-tabular text-base font-semibold text-[#f5b661]">
                ${Math.round(station.cash)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-[#a88d73]">Sales</div>
              <div className="font-mono-tabular text-base font-semibold text-[#f4ebe1]">
                {station.storeSales}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Counter"
              className="p-2 rounded-md bg-[#2d221b] hover:bg-[#3d2e24] text-[#e7d6c3] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Active Waiting Customers Section */}
        <div className="px-6 py-3.5 border-b border-[#34261c] bg-[#1f1712]">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#e8b473]">
              Customers at the Counter ({waitingCustomers.length})
            </h3>
            {station.player.carriedItemName && (
              <span className="text-xs text-[#9be0a5] font-medium">
                In Hands: {station.player.carriedItemName}
              </span>
            )}
          </div>

          {waitingCustomers.length === 0 ? (
            <div className="text-xs text-[#9e8670] py-1">
              No customers waiting right now — drivers entering the pumps will step into the mart shortly.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {waitingCustomers.map((cust) => {
                const stockItem = station.storeItems.find((i) => i.id === cust.requestedItemId);
                const hasStock =
                  (stockItem && stockItem.stock > 0) ||
                  station.player.carriedItemId === cust.requestedItemId ||
                  station.player.carriedCategory === cust.requestedCategory;
                const patiencePct = Math.max(
                  0,
                  Math.min(100, Math.round((cust.patience / Math.max(1, cust.maxPatience)) * 100)),
                );
                return (
                  <div
                    key={cust.id}
                    className="p-3 rounded-md bg-[#271e18] border border-[#4a3628] flex flex-col justify-between gap-2"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-[#f5e7d5] truncate">
                          {cust.name}
                        </span>
                        <span className="font-mono-tabular text-xs font-semibold text-[#f5b661] shrink-0">
                          ${cust.offerPrice}+tip
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-[#cfb8a1] truncate">
                        Wants: <strong className="text-[#fff0db]">{cust.requestedItemName}</strong>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full rounded bg-[#18120e] overflow-hidden">
                        <div
                          className={`h-full transition-all duration-150 ${
                            patiencePct < 30 ? 'bg-[#d94d3b]' : 'bg-[#e3963e]'
                          }`}
                          style={{ width: `${patiencePct}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!hasStock}
                      onClick={() => onServeCustomer(cust.id)}
                      aria-label={`Provide ${cust.requestedItemName} to ${cust.name}`}
                      className={`w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer ${
                        hasStock
                          ? 'bg-[#d87930] hover:bg-[#e6873e] text-[#17110d]'
                          : 'bg-[#2c221b] text-[#756151] cursor-not-allowed'
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      {hasStock ? 'Provide Item' : 'Out of Stock'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Category filter bar + Restock All */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-b border-[#32241b] bg-[#18120e]">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Store shelf categories">
            {CATEGORY_TABS.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#c96a29] text-[#17110d] font-semibold'
                      : 'bg-[#261e18] text-[#cbb6a0] hover:text-[#f6e8d5]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={station.cash < 18}
            onClick={onRestockAll}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
              station.cash >= 18
                ? 'border-[#614734] bg-[#2a2019] hover:bg-[#3a2c22] text-[#f3e1cc]'
                : 'border-[#33261d] bg-[#1e1712] text-[#665548] cursor-not-allowed'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Restock All ($18)
          </button>
        </div>

        {/* Shelf items grid */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {filteredItems.map((item) => {
            const canPickup = item.stock > 0;
            const isCarried = station.player.carriedItemId === item.id;
            const restockCost = Math.max(2, Math.round(item.price * 0.45));
            const canRestock = item.stock < item.maxStock && station.cash >= restockCost;

            const CategoryIcon =
              item.category === 'snacks'
                ? Coffee
                : item.category === 'oil'
                  ? Droplets
                  : Wrench;

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between p-4 rounded-md bg-[#221a15] border border-[#3a2b20]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CategoryIcon className="w-4 h-4 text-[#e09348] shrink-0" />
                      <h3 className="text-sm font-semibold text-[#f4e8d8] leading-snug">
                        {item.name}
                      </h3>
                    </div>
                    <span className="font-mono-tabular text-sm font-semibold text-[#f5b661] shrink-0">
                      ${item.price}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#b59c85] leading-relaxed">
                    {item.description}
                  </p>
                  <div className="mt-2.5 flex items-center gap-2 text-[11px] text-[#9c846d] font-mono-tabular">
                    <span>{item.unitLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className={item.stock <= 2 ? 'text-[#f0836a] font-semibold' : 'text-[#e2c6a8]'}>
                      Shelf {item.stock}/{item.maxStock}
                    </span>
                  </div>
                </div>

                <div className="mt-3.5 pt-3 border-t border-[#32251b] flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!canPickup}
                    onClick={() => onPickupShelfItem(item.category, item.id)}
                    aria-label={`Pick up ${item.name}`}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                      isCarried
                        ? 'bg-[#3d6b47] text-[#eefae8] cursor-pointer'
                        : canPickup
                          ? 'bg-[#d47530] hover:bg-[#e0823d] text-[#17110d] cursor-pointer'
                          : 'bg-[#2b221c] text-[#6d5b4c] cursor-not-allowed'
                    }`}
                  >
                    <HandHelping className="w-3.5 h-3.5" />
                    {isCarried ? 'Holding in Hands' : 'Pick Up'}
                  </button>
                  <button
                    type="button"
                    disabled={!canRestock}
                    onClick={() => onRestockItem(item.id)}
                    aria-label={`Restock ${item.name}`}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                      canRestock
                        ? 'border-[#543d2c] bg-[#2a2019] hover:bg-[#382b22] text-[#e0c7ae] cursor-pointer'
                        : 'border-[#30241b] bg-[#1e1712] text-[#5e4d40] cursor-not-allowed'
                    }`}
                  >
                    <RefreshCw className="w-3 h-3" />
                    +4 (${restockCost})
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-[#32241b] bg-[#18120e] flex items-center justify-between text-xs text-[#9c846d]">
          <div className="flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5 text-[#c97e3c]" />
            <span>Tip: You can also walk straight to the 3D shelves & customers inside Highway Mart with WASD + E.</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded bg-[#2d221b] hover:bg-[#3e3026] text-[#f4e8d8] font-medium whitespace-nowrap cursor-pointer"
          >
            Back to Floor
          </button>
        </div>
      </div>
    </div>
  );
}
