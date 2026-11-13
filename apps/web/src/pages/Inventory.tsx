import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Package,
  Plus,
  Cpu,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Input,
  Select,
  Badge,
  Modal,
  Field,
  Spinner,
  EmptyState,
  Card,
} from '@edugex/ui';
import { api } from '../lib/api';

interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  quantityOnHand: number;
  reorderLevel: number;
  unitCostPaise: number;
  salePricePaise: number;
  isLowStock?: boolean;
}

interface FixedAssetItem {
  id: string;
  assetTag: string;
  name: string;
  category: string;
  location?: string;
  purchaseDate: string;
  purchaseCostPaise: number;
  salvageValuePaise: number;
  usefulLifeYears: number;
  accumulatedDepreciationPaise?: number;
  netBookValuePaise?: number;
  status: string;
}

export function Inventory() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<'stock' | 'assets'>('stock');

  // Modals
  const [newItemModalOpen, setNewItemModalOpen] = useState(false);
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [newAssetModalOpen, setNewAssetModalOpen] = useState(false);
  const [selectedStockItem, setSelectedStockItem] = useState<InventoryItem | null>(null);

  // New Item State
  const [itemSku, setItemSku] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState('stationery');
  const [itemUnit, setItemUnit] = useState('pcs');
  const [itemQty, setItemQty] = useState('100');
  const [itemReorder, setItemReorder] = useState('20');
  const [itemCostInr, setItemCostInr] = useState('50');
  const [itemPriceInr, setItemPriceInr] = useState('80');

  // Issue Item State
  const [issueQty, setIssueQty] = useState('1');
  const [issueRecipient, setIssueRecipient] = useState('');
  const [issueNotes, setIssueNotes] = useState('');
  const [issuing, setIssuing] = useState(false);

  // New Asset State
  const [assetTag, setAssetTag] = useState('');
  const [assetName, setAssetName] = useState('');
  const [assetCat, setAssetCat] = useState('furniture');
  const [assetLocation, setAssetLocation] = useState('Main Academic Block');
  const [assetDate, setAssetDate] = useState(new Date().toISOString().split('T')[0]);
  const [assetCostInr, setAssetCostInr] = useState('150000');
  const [assetLifeYears, setAssetLifeYears] = useState('5');
  const [assetSalvageInr, setAssetSalvageInr] = useState('15000');

  // Queries
  const { data: stockData, isLoading: stockLoading } = useQuery({
    queryKey: ['inventory', 'items'],
    queryFn: () => api.get<InventoryItem[]>('/api/inventory/items'),
  });

  const { data: assetsData, isLoading: assetsLoading } = useQuery({
    queryKey: ['inventory', 'assets'],
    queryFn: () => api.get<FixedAssetItem[]>('/api/inventory/assets'),
  });

  const handleCreateStockItem = async () => {
    if (!itemSku || !itemName) return;
    try {
      await api.post('/api/inventory/items', {
        sku: itemSku.toUpperCase(),
        name: itemName,
        category: itemCategory,
        unit: itemUnit,
        quantityOnHand: Number(itemQty),
        reorderLevel: Number(itemReorder),
        unitCostPaise: Math.round(parseFloat(itemCostInr) * 100),
        salePricePaise: Math.round(parseFloat(itemPriceInr) * 100),
      });
      setNewItemModalOpen(false);
      setItemSku('');
      setItemName('');
      qc.invalidateQueries({ queryKey: ['inventory', 'items'] });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to create inventory item');
    }
  };

  const handleIssueItem = async () => {
    if (!selectedStockItem || !issueQty) return;
    setIssuing(true);
    try {
      await api.post(`/api/inventory/items/${selectedStockItem.id}/issue`, {
        quantity: Number(issueQty),
        recipientType: 'student',
        recipientId: 'stu_0001',
        remarks: issueNotes || `Issued to student: ${issueRecipient}`,
      });
      setIssueModalOpen(false);
      setSelectedStockItem(null);
      setIssueQty('1');
      setIssueRecipient('');
      qc.invalidateQueries({ queryKey: ['inventory', 'items'] });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to issue inventory item');
    } finally {
      setIssuing(false);
    }
  };

  const handleCreateAsset = async () => {
    if (!assetTag || !assetName) return;
    try {
      await api.post('/api/inventory/assets', {
        assetTag: assetTag.toUpperCase(),
        name: assetName,
        category: assetCat,
        location: assetLocation,
        purchaseDate: assetDate,
        purchaseCostPaise: Math.round(parseFloat(assetCostInr) * 100),
        usefulLifeYears: Number(assetLifeYears),
        salvageValuePaise: Math.round(parseFloat(assetSalvageInr) * 100),
      });
      setNewAssetModalOpen(false);
      setAssetTag('');
      setAssetName('');
      qc.invalidateQueries({ queryKey: ['inventory', 'assets'] });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to register fixed asset');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory, Stock & Fixed Asset Register"
        description="Consumables stock tracking (uniforms, books, stationery, lab items), automated reorder level alerts, stock issue/sales, and straight-line asset depreciation."
        actions={
          <div className="flex items-center gap-2">
            {activeTab === 'stock' ? (
              <Button variant="primary" size="sm" onClick={() => setNewItemModalOpen(true)}>
                <Plus className="w-3.5 h-3.5 mr-1" />
                Add Stock Item
              </Button>
            ) : (
              <Button variant="primary" size="sm" onClick={() => setNewAssetModalOpen(true)}>
                <Plus className="w-3.5 h-3.5 mr-1" />
                Register Fixed Asset
              </Button>
            )}
          </div>
        }
      />

      {/* Tabs */}
      <div className="border-b border-[var(--hairline)] flex gap-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('stock')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'stock'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Package className="w-4 h-4" />
          Consumables & Store Inventory
        </button>
        <button
          onClick={() => setActiveTab('assets')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'assets'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Cpu className="w-4 h-4" />
          Fixed Asset Register & Depreciation
        </button>
      </div>

      {/* TAB 1: STOCK INVENTORY */}
      {activeTab === 'stock' && (
        <Card className="border border-[var(--hairline)] overflow-hidden">
          <div className="p-4 border-b border-[var(--hairline)] flex items-center justify-between">
            <div>
              <h3 className="font-display font-semibold text-sm text-[var(--ink)]">
                School Store & Consumables Ledger
              </h3>
              <p className="text-xs text-[var(--muted-ink)]">
                Uniforms, textbooks, notebooks, laboratory supplies, and sports kits.
              </p>
            </div>
          </div>

          {stockLoading ? (
            <div className="py-12 flex justify-center">
              <Spinner label="Loading inventory items…" />
            </div>
          ) : stockData && stockData.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)] font-semibold uppercase tracking-wider">
                    <th className="p-3">SKU</th>
                    <th className="p-3">Item Description</th>
                    <th className="p-3">Category</th>
                    <th className="p-3 text-right">In Stock</th>
                    <th className="p-3 text-right">Reorder Level</th>
                    <th className="p-3 text-right">Unit Cost</th>
                    <th className="p-3 text-right">Sale Price</th>
                    <th className="p-3 text-center">Alert</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {stockData.map((item) => (
                    <tr key={item.id} className="hover:bg-[var(--paper)]/50">
                      <td className="p-3 font-mono font-bold text-[var(--ink)]">{item.sku}</td>
                      <td className="p-3 font-semibold text-[var(--ink)]">{item.name}</td>
                      <td className="p-3 uppercase text-[11px] font-mono text-[var(--muted-ink)]">
                        {item.category.replace('_', ' ')}
                      </td>
                      <td className="p-3 text-right font-mono font-bold">
                        {item.quantityOnHand} {item.unit}
                      </td>
                      <td className="p-3 text-right font-mono text-[var(--muted-ink)]">
                        {item.reorderLevel} {item.unit}
                      </td>
                      <td className="p-3 text-right font-mono">
                        ₹{(item.unitCostPaise / 100).toFixed(2)}
                      </td>
                      <td className="p-3 text-right font-mono font-medium text-emerald-800">
                        ₹{(item.salePricePaise / 100).toFixed(2)}
                      </td>
                      <td className="p-3 text-center">
                        {item.quantityOnHand <= item.reorderLevel ? (
                          <Badge tone="oxblood">LOW STOCK</Badge>
                        ) : (
                          <Badge tone="forest">ADEQUATE</Badge>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-xs h-7 px-2"
                          onClick={() => {
                            setSelectedStockItem(item);
                            setIssueModalOpen(true);
                          }}
                        >
                          Issue / Sell
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No Stock Items" description="Add stock items like textbooks, uniforms, or stationery." />
          )}
        </Card>
      )}

      {/* TAB 2: FIXED ASSETS */}
      {activeTab === 'assets' && (
        <Card className="border border-[var(--hairline)] overflow-hidden">
          <div className="p-4 border-b border-[var(--hairline)] flex items-center justify-between">
            <div>
              <h3 className="font-display font-semibold text-sm text-[var(--ink)]">
                Institutional Fixed Asset Register
              </h3>
              <p className="text-xs text-[var(--muted-ink)]">
                Straight-line depreciation computed annually based on historical cost and salvage value.
              </p>
            </div>
          </div>

          {assetsLoading ? (
            <div className="py-12 flex justify-center">
              <Spinner label="Loading fixed assets…" />
            </div>
          ) : assetsData && assetsData.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)] font-semibold uppercase tracking-wider">
                    <th className="p-3">Asset Tag</th>
                    <th className="p-3">Asset Description</th>
                    <th className="p-3">Classification</th>
                    <th className="p-3">Location</th>
                    <th className="p-3">Purchase Date</th>
                    <th className="p-3 text-right">Historical Cost</th>
                    <th className="p-3 text-right">Useful Life</th>
                    <th className="p-3 text-right">Accumulated Depr.</th>
                    <th className="p-3 text-right">Net Book Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {assetsData.map((ast) => (
                    <tr key={ast.id} className="hover:bg-[var(--paper)]/50">
                      <td className="p-3 font-mono font-bold text-[var(--ink)]">{ast.assetTag}</td>
                      <td className="p-3 font-semibold text-[var(--ink)]">{ast.name}</td>
                      <td className="p-3 uppercase text-[11px] font-mono text-[var(--muted-ink)]">{ast.category}</td>
                      <td className="p-3">{ast.location ?? 'Campus'}</td>
                      <td className="p-3 font-mono">{ast.purchaseDate}</td>
                      <td className="p-3 text-right font-mono font-medium">
                        ₹{(ast.purchaseCostPaise / 100).toFixed(2)}
                      </td>
                      <td className="p-3 text-right font-mono">{ast.usefulLifeYears} yrs</td>
                      <td className="p-3 text-right font-mono text-[var(--oxblood)]">
                        ₹{((ast.accumulatedDepreciationPaise ?? 0) / 100).toFixed(2)}
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-emerald-800">
                        ₹{((ast.netBookValuePaise ?? ast.purchaseCostPaise) / 100).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No Assets Registered" description="Click 'Register Fixed Asset' above to track institutional property." />
          )}
        </Card>
      )}

      {/* NEW STOCK ITEM MODAL */}
      <Modal
        open={newItemModalOpen}
        onOpenChange={setNewItemModalOpen}
        title="Add Store Inventory Item"
        description="Register a new retail or consumable item into the school inventory"
        wide
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setNewItemModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleCreateStockItem}>
              Create Item
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <Field id="sku-val" label="SKU / Barcode" required>
              <Input
                id="sku-val"
                placeholder="e.g. UNIF-BLAZ-36"
                value={itemSku}
                onChange={(e) => setItemSku(e.target.value)}
              />
            </Field>

            <Field id="name-val" label="Item Description" required>
              <Input
                id="name-val"
                placeholder="e.g. Heritage Official Blazer (Size 36)"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Field id="cat-val" label="Category" required>
              <Select
                id="cat-val"
                value={itemCategory}
                onChange={(e) => setItemCategory(e.target.value)}
              >
                <option value="uniform">Uniform & Apparel</option>
                <option value="book">Textbook & Courseware</option>
                <option value="stationery">Stationery & Notebooks</option>
                <option value="lab_supplies">Science & Chemistry Consumables</option>
                <option value="sports">Sports & Physical Ed Gear</option>
              </Select>
            </Field>

            <Field id="unit-val" label="Unit of Measure" required>
              <Input
                id="unit-val"
                placeholder="e.g. pcs, sets, packets, boxes"
                value={itemUnit}
                onChange={(e) => setItemUnit(e.target.value)}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-[var(--hairline)] pt-3">
            <Field id="qty-val" label="Initial Quantity">
              <Input
                id="qty-val"
                type="number"
                value={itemQty}
                onChange={(e) => setItemQty(e.target.value)}
              />
            </Field>

            <Field id="reorder-val" label="Reorder Alert Level">
              <Input
                id="reorder-val"
                type="number"
                value={itemReorder}
                onChange={(e) => setItemReorder(e.target.value)}
              />
            </Field>

            <Field id="cost-val" label="Purchase Cost (₹)">
              <Input
                id="cost-val"
                type="number"
                step="0.01"
                value={itemCostInr}
                onChange={(e) => setItemCostInr(e.target.value)}
              />
            </Field>

            <Field id="price-val" label="Counter Sale Price (₹)">
              <Input
                id="price-val"
                type="number"
                step="0.01"
                value={itemPriceInr}
                onChange={(e) => setItemPriceInr(e.target.value)}
              />
            </Field>
          </div>
        </div>
      </Modal>

      {/* ISSUE STOCK MODAL */}
      <Modal
        open={issueModalOpen}
        onOpenChange={setIssueModalOpen}
        title="Issue / Sell Inventory Item"
        description={`Item: ${selectedStockItem?.name} (Current Stock: ${selectedStockItem?.quantityOnHand} ${selectedStockItem?.unit})`}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setIssueModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={issuing}
              onClick={handleIssueItem}
            >
              Confirm Issue
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <Field id="iss-qty" label="Quantity to Issue" required>
            <Input
              id="iss-qty"
              type="number"
              min="1"
              max={selectedStockItem?.quantityOnHand || 1}
              value={issueQty}
              onChange={(e) => setIssueQty(e.target.value)}
            />
          </Field>

          <Field id="iss-rec" label="Issued To (Student / Staff / Dept)">
            <Input
              id="iss-rec"
              placeholder="e.g. Aarav Sharma (Class 10-A) or Science Dept"
              value={issueRecipient}
              onChange={(e) => setIssueRecipient(e.target.value)}
            />
          </Field>

          <Field id="iss-rem" label="Remarks / Receipt Ref">
            <Input
              id="iss-rem"
              placeholder="e.g. Issued against Fee Receipt REC-2026-00001"
              value={issueNotes}
              onChange={(e) => setIssueNotes(e.target.value)}
            />
          </Field>
        </div>
      </Modal>

      {/* REGISTER FIXED ASSET MODAL */}
      <Modal
        open={newAssetModalOpen}
        onOpenChange={setNewAssetModalOpen}
        title="Register Fixed Asset"
        description="Record long-term capital assets for straight-line depreciation accounting"
        wide
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setNewAssetModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleCreateAsset}>
              Register Asset
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <Field id="ast-tag" label="Asset Barcode / Tag" required>
              <Input
                id="ast-tag"
                placeholder="e.g. AST-SB-2026-001"
                value={assetTag}
                onChange={(e) => setAssetTag(e.target.value)}
              />
            </Field>

            <Field id="ast-name" label="Asset Name & Model" required>
              <Input
                id="ast-name"
                placeholder="e.g. Interactive Smart Whiteboard 75-inch"
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
              />
            </Field>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Field id="ast-cat" label="Category" required>
              <Select
                id="ast-cat"
                value={assetCat}
                onChange={(e) => setAssetCat(e.target.value)}
              >
                <option value="furniture">Furniture & Fixtures</option>
                <option value="it_hardware">IT Hardware & Computers</option>
                <option value="lab_equipment">Scientific & Lab Equipment</option>
                <option value="vehicle">Buses & Motor Fleet</option>
                <option value="building">Campus Infrastructure</option>
              </Select>
            </Field>

            <Field id="ast-loc" label="Physical Campus Location">
              <Input
                id="ast-loc"
                placeholder="e.g. Computer Science Lab 2"
                value={assetLocation}
                onChange={(e) => setAssetLocation(e.target.value)}
              />
            </Field>

            <Field id="ast-date" label="Purchase Date" required>
              <Input
                id="ast-date"
                type="date"
                value={assetDate}
                onChange={(e) => setAssetDate(e.target.value)}
              />
            </Field>
          </div>

          <div className="grid grid-cols-3 gap-3 border-t border-[var(--hairline)] pt-3">
            <Field id="ast-cost" label="Purchase Cost (₹)" required>
              <Input
                id="ast-cost"
                type="number"
                step="0.01"
                value={assetCostInr}
                onChange={(e) => setAssetCostInr(e.target.value)}
              />
            </Field>

            <Field id="ast-life" label="Useful Life (Years)" required>
              <Input
                id="ast-life"
                type="number"
                value={assetLifeYears}
                onChange={(e) => setAssetLifeYears(e.target.value)}
              />
            </Field>

            <Field id="ast-salv" label="Estimated Salvage Value (₹)">
              <Input
                id="ast-salv"
                type="number"
                step="0.01"
                value={assetSalvageInr}
                onChange={(e) => setAssetSalvageInr(e.target.value)}
              />
            </Field>
          </div>
        </div>
      </Modal>
    </div>
  );
}
