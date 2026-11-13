import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Coffee,
  ShoppingBag,
  Barcode,
  CheckCircle2,
  AlertTriangle,
  Award,
  Wallet,
  ShieldAlert,
  Download,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Badge,
  Card,
  Spinner,
} from '@edugex/ui';
import { api } from '../lib/api';

interface BookCopyItem {
  id: string;
  bookId: string;
  bookTitle?: string;
  accessionNumber: string;
  barcode: string;
  copyNumber: number;
  shelfLocation: string;
  status: 'available' | 'issued' | 'reserved' | 'lost' | 'maintenance';
  physicalCondition: 'mint' | 'good' | 'worn' | 'damaged';
}

interface DigitalAssetItem {
  id: string;
  title: string;
  author: string;
  minClassGrade: number;
  maxClassGrade: number;
  fileSizeBytes: number;
  downloadCount: number;
  category: string;
}

interface CanteenItem {
  id: string;
  name: string;
  category: string;
  pricePaise: number;
  allergens: string[];
  isAvailable: boolean;
  calories: number;
}

interface StoreItem {
  id: string;
  name: string;
  category: string;
  sizeOrVariant: string;
  pricePaise: number;
  stockQuantity: number;
  reorderLevel: number;
}

interface StudentWallet {
  wallet: {
    id: string;
    studentId: string;
    balancePaise: number;
    dailyLimitPaise: number;
    parentDailyCapApproved: boolean;
  };
  allergies: string[];
}

export function LibraryCanteenDepth() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<'library' | 'digital' | 'canteen' | 'store'>('library');
  const [selectedStudentId] = useState('st_demo1');
  const [orderNotice, setOrderNotice] = useState<{ type: 'success' | 'danger'; message: string } | null>(null);

  // Fetch Library Copies
  const { data: copiesData, isLoading: copiesLoading } = useQuery({
    queryKey: ['library-copies'],
    queryFn: () =>
      api.get<{ copies: BookCopyItem[] }>('/api/library/depth/copies/all'),
  });

  // Fetch Digital Library Assets
  const { data: digitalData } = useQuery({
    queryKey: ['digital-assets'],
    queryFn: () =>
      api.get<{ assets: DigitalAssetItem[] }>('/api/library/depth/digital-assets'),
  });

  // Fetch Reading Leaderboard
  const { data: leaderboardData } = useQuery({
    queryKey: ['reading-leaderboard'],
    queryFn: () =>
      api.get<{
        leaderboard: Array<{ rank: number; studentName: string; grade: string; booksRead: number; badge: string }>;
      }>('/api/library/depth/reading-challenges'),
  });

  // Fetch Canteen Items
  const { data: canteenData } = useQuery({
    queryKey: ['canteen-items'],
    queryFn: () =>
      api.get<{ items: CanteenItem[] }>('/api/canteen/pos/items'),
  });

  // Fetch Student Wallet & Allergies
  const { data: walletData } = useQuery({
    queryKey: ['canteen-wallet', selectedStudentId],
    queryFn: () =>
      api.get<StudentWallet>(`/api/canteen/pos/wallet/${selectedStudentId}`),
  });

  // Fetch School Store Items
  const { data: storeData, isLoading: storeLoading } = useQuery({
    queryKey: ['store-items'],
    queryFn: () =>
      api.get<{ items: StoreItem[] }>('/api/canteen/pos/store-items'),
  });

  // Issue Book Copy Mutation
  const issueCopyMutation = useMutation({
    mutationFn: ({ copyId, memberId }: { copyId: string; memberId: string }) =>
      api.post('/api/library/depth/circulation/issue', {
        copyId,
        memberId,
        memberType: 'student',
        dueDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['library-copies'] });
    },
  });

  // Return Book Copy Mutation
  const returnCopyMutation = useMutation({
    mutationFn: ({ copyId }: { copyId: string }) =>
      api.post<{ finePaise: number }>('/api/library/depth/circulation/return', {
        copyId,
        conditionAtReturn: 'good',
      }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['library-copies'] });
      alert(data.finePaise > 0 ? `Book returned. Overdue fine calculated: ₹${(data.finePaise / 100).toFixed(2)}` : 'Book returned successfully with zero overdue fine.');
    },
  });

  // POS Order Mutation with Allergen & Daily Cap Validation
  const placeOrderMutation = useMutation({
    mutationFn: (item: CanteenItem) =>
      api.post<{ totalPaise: number; remainingBalancePaise: number }>('/api/canteen/pos/orders', {
        studentId: selectedStudentId,
        items: [{ itemId: item.id, itemName: item.name, pricePaise: item.pricePaise, allergens: item.allergens }],
      }),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['canteen-wallet'] });
      setOrderNotice({
        type: 'success',
        message: `Order authorized! Transaction completed for ₹${(data.totalPaise / 100).toFixed(2)}. Remaining wallet balance: ₹${(data.remainingBalancePaise / 100).toFixed(2)}`,
      });
    },
    onError: (err: { message?: string }) => {
      setOrderNotice({
        type: 'danger',
        message: err.message || 'Order rejected: Allergen conflict or insufficient wallet balance.',
      });
    },
  });

  const libraryCopies = copiesData?.copies || [];
  const digitalAssets = digitalData?.assets || [];
  const leaderboard = leaderboardData?.leaderboard || [];
  const canteenItems = canteenData?.items || [];
  const storeItems = storeData?.items || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Library Accession, Canteen POS & School Store"
        description="Individual book copy barcodes, automated grace-period fines, allergen screening, and student prepaid meal wallets"
      />

      {/* Tabs */}
      <div className="flex border-b border-[var(--border-subtle)] space-x-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('library')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'library'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          Accession Desk ({libraryCopies.length})
        </button>
        <button
          onClick={() => setActiveTab('digital')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'digital'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Award className="w-4 h-4" />
          Digital Assets & Reading Challenge
        </button>
        <button
          onClick={() => setActiveTab('canteen')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'canteen'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Coffee className="w-4 h-4" />
          Canteen POS & Meal Wallets
        </button>
        <button
          onClick={() => setActiveTab('store')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'store'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          Uniform & Book Store ({storeItems.length})
        </button>
      </div>

      {/* Tab 1: Library Accession Desk */}
      {activeTab === 'library' && (
        <div className="space-y-4">
          <Card className="p-0 border border-[var(--border-subtle)]">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div>
                <h3 className="font-serif font-bold text-slate-900">Accessioned Physical Copies</h3>
                <p className="text-xs text-slate-500 font-mono">
                  Standard 14-day loan rule • 2-day grace period • ₹5/day overdue fine
                </p>
              </div>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600 font-mono">
                <tr>
                  <th className="p-3">Accession #</th>
                  <th className="p-3">Barcode</th>
                  <th className="p-3">Copy #</th>
                  <th className="p-3">Shelf</th>
                  <th className="p-3">Condition</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Circulation Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-sans">
                {copiesLoading ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center">
                      <Spinner label="Loading book copies..." />
                    </td>
                  </tr>
                ) : (
                  libraryCopies.map((copy) => (
                    <tr key={copy.id} className="hover:bg-slate-50/50">
                      <td className="p-3 font-mono font-bold text-slate-900">{copy.accessionNumber}</td>
                      <td className="p-3 font-mono text-slate-600 flex items-center gap-1.5">
                        <Barcode className="w-4 h-4 text-slate-400" />
                        <span>{copy.barcode}</span>
                      </td>
                      <td className="p-3 font-mono">Copy #{copy.copyNumber}</td>
                      <td className="p-3 font-mono font-medium text-slate-700">{copy.shelfLocation}</td>
                      <td className="p-3 capitalize">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                            copy.physicalCondition === 'mint'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {copy.physicalCondition}
                        </span>
                      </td>
                      <td className="p-3">
                        <Badge tone={copy.status === 'available' ? 'forest' : 'brass'}>
                          {copy.status}
                        </Badge>
                      </td>
                      <td className="p-3">
                        {copy.status === 'available' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              issueCopyMutation.mutate({ copyId: copy.id, memberId: selectedStudentId });
                            }}
                          >
                            Issue to Student
                          </Button>
                        ) : copy.status === 'issued' ? (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => returnCopyMutation.mutate({ copyId: copy.id })}
                          >
                            Scan Return
                          </Button>
                        ) : (
                          <span className="text-slate-400 text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* Tab 2: Digital Assets & Reading Challenge */}
      {activeTab === 'digital' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Digital Library Assets */}
            <Card className="p-0 border border-[var(--border-subtle)]">
              <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <div>
                  <h3 className="font-serif font-bold text-slate-900">E-Books & NCERT Digital Repositories</h3>
                  <p className="text-xs text-slate-500">Class-grade gated PDF and interactive readers</p>
                </div>
              </div>
              <div className="divide-y divide-[var(--border-subtle)] text-xs">
                {digitalAssets.map((asset) => (
                  <div key={asset.id} className="p-4 hover:bg-slate-50/50 flex items-center justify-between">
                    <div className="space-y-1">
                      <div className="font-semibold text-slate-900 text-sm">{asset.title}</div>
                      <div className="text-slate-500">By {asset.author} • Category: {asset.category}</div>
                      <div className="font-mono text-slate-400 text-[11px]">
                        Grades {asset.minClassGrade} - {asset.maxClassGrade} • {(asset.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-xs text-slate-600 mb-1.5">{asset.downloadCount} reads</div>
                      <Button size="sm" variant="outline">
                        <Download className="w-3.5 h-3.5 mr-1" />
                        Read PDF
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Reading Challenge Leaderboard */}
            <Card className="p-0 border border-[var(--border-subtle)]">
              <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <div>
                  <h3 className="font-serif font-bold text-slate-900">Annual Reading Challenge Leaderboard</h3>
                  <p className="text-xs text-slate-500">Motivating extracurricular reading milestones</p>
                </div>
                <Badge tone="neutral">Term 2026</Badge>
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600 font-mono">
                  <tr>
                    <th className="p-3">Rank</th>
                    <th className="p-3">Student Name</th>
                    <th className="p-3">Class</th>
                    <th className="p-3">Books Read</th>
                    <th className="p-3">Badge Tier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-sans">
                  {leaderboard.map((l) => (
                    <tr key={l.rank} className="hover:bg-slate-50/50">
                      <td className="p-3 font-mono font-bold text-slate-800">#{l.rank}</td>
                      <td className="p-3 font-semibold text-slate-900">{l.studentName}</td>
                      <td className="p-3 font-mono text-slate-600">{l.grade}</td>
                      <td className="p-3 font-mono font-bold text-blue-700">{l.booksRead} books</td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                            l.badge === 'Platinum'
                              ? 'bg-purple-100 text-purple-900'
                              : l.badge === 'Gold'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-slate-100 text-slate-800'
                          }`}
                        >
                          {l.badge}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>
        </div>
      )}

      {/* Tab 3: Canteen POS & Meal Wallets */}
      {activeTab === 'canteen' && (
        <div className="space-y-4">
          {/* Order Notice Banner */}
          {orderNotice && (
            <div
              className={`p-4 rounded-lg flex items-center justify-between text-xs border ${
                orderNotice.type === 'danger'
                  ? 'bg-red-50 text-red-900 border-red-200'
                  : 'bg-emerald-50 text-emerald-900 border-emerald-200'
              }`}
            >
              <div className="flex items-center gap-2 font-medium">
                {orderNotice.type === 'danger' ? (
                  <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                )}
                <span>{orderNotice.message}</span>
              </div>
              <button onClick={() => setOrderNotice(null)} className="underline font-mono">
                Dismiss
              </button>
            </div>
          )}

          {/* Student Wallet Status Header */}
          <div className="bg-[var(--paper-card)] p-4 rounded-lg border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-800">
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs uppercase text-slate-500 font-mono">Prepaid Smart Wallet (Aarav Sharma - Class 9-A)</div>
                <div className="text-xl font-mono font-bold text-slate-900">
                  ₹{((walletData?.wallet?.balancePaise || 50000) / 100).toFixed(2)}
                  <span className="text-xs font-normal text-slate-500 ml-2">
                    (Daily Cap: ₹{((walletData?.wallet?.dailyLimitPaise || 15000) / 100).toFixed(2)})
                  </span>
                </div>
              </div>
            </div>

            {/* Medical Allergies Banner */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase text-red-700 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" /> Medical Allergens on File:
              </span>
              <div className="flex gap-1.5">
                {(walletData?.allergies?.length ? walletData.allergies : ['Peanuts', 'Shellfish']).map((allg) => (
                  <span
                    key={allg}
                    className="px-2 py-0.5 rounded bg-red-100 text-red-800 text-[11px] font-mono font-semibold"
                  >
                    {allg}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Canteen POS Menu */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {canteenItems.map((item) => {
              const hasAllergenConflict = item.allergens.some((a) =>
                (walletData?.allergies || ['Peanuts']).map((x) => x.toLowerCase()).includes(a.toLowerCase())
              );
              return (
                <Card
                  key={item.id}
                  className={`p-4 border transition-colors flex flex-col justify-between ${
                    hasAllergenConflict ? 'border-red-300 bg-red-50/20' : 'border-[var(--border-subtle)]'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between">
                      <h4 className="font-serif font-bold text-slate-900">{item.name}</h4>
                      <span className="font-mono font-bold text-slate-900">
                        ₹{(item.pricePaise / 100).toFixed(2)}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 flex items-center justify-between font-mono">
                      <span>{item.category}</span>
                      <span>{item.calories} kcal</span>
                    </div>
                    {item.allergens.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {item.allergens.map((alg) => (
                          <span
                            key={alg}
                            className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${
                              (walletData?.allergies || ['Peanuts'])
                                .map((x) => x.toLowerCase())
                                .includes(alg.toLowerCase())
                                ? 'bg-red-200 text-red-900 font-bold'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {alg}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-[var(--border-subtle)]">
                    {hasAllergenConflict ? (
                      <div className="flex items-center gap-1.5 text-red-700 text-xs font-semibold">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>Blocked by Medical Allergen Filter</span>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        variant="primary"
                        className="w-full"
                        disabled={placeOrderMutation.isPending || !item.isAvailable}
                        onClick={() => placeOrderMutation.mutate(item)}
                      >
                        POS Order (₹{(item.pricePaise / 100).toFixed(2)})
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 4: Uniform & Book Store */}
      {activeTab === 'store' && (
        <Card className="p-0 border border-[var(--border-subtle)]">
          <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <div>
              <h3 className="font-serif font-bold text-slate-900">Official School Store Inventory</h3>
              <p className="text-xs text-slate-500 font-mono">Uniform sets, laboratory kits, and curriculum stationery</p>
            </div>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600 font-mono">
              <tr>
                <th className="p-3">Item Name</th>
                <th className="p-3">Category</th>
                <th className="p-3">Variant / Size</th>
                <th className="p-3">Price</th>
                <th className="p-3">In Stock</th>
                <th className="p-3">Reorder Threshold</th>
                <th className="p-3">Stock Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] font-sans">
              {storeLoading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center">
                    <Spinner label="Loading inventory..." />
                  </td>
                </tr>
              ) : (
                storeItems.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50/50">
                    <td className="p-3 font-semibold text-slate-900">{st.name}</td>
                    <td className="p-3 capitalize text-slate-600 font-mono">{st.category}</td>
                    <td className="p-3 font-mono">{st.sizeOrVariant}</td>
                    <td className="p-3 font-mono font-bold text-slate-900">
                      ₹{(st.pricePaise / 100).toFixed(2)}
                    </td>
                    <td className="p-3 font-mono font-bold">{st.stockQuantity} units</td>
                    <td className="p-3 font-mono text-slate-500">{st.reorderLevel} units</td>
                    <td className="p-3">
                      {st.stockQuantity <= st.reorderLevel ? (
                        <Badge tone="brass">Reorder Low</Badge>
                      ) : (
                        <Badge tone="forest">In Stock</Badge>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
