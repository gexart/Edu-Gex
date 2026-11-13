import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Scale,
  FileSpreadsheet,
  Building,
  Plus,
  TrendingUp,
  Receipt,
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

interface ChartAccount {
  id: string;
  code: string;
  name: string;
  type: 'asset' | 'liability' | 'equity' | 'income' | 'expense';
  balancePaise: number;
  totalDebitsPaise?: number;
  totalCreditsPaise?: number;
  netBalancePaise?: number;
  netBalanceFormatted?: string;
  isSystem: boolean;
  status: string;
}

interface JournalEntryLine {
  accountId: string;
  entryType: 'debit' | 'credit';
  amountPaise: number;
  amountFormatted?: string;
  accountName?: string;
  accountCode?: string;
}

interface JournalEntry {
  id: string;
  entryNumber: string;
  entryDate: string;
  narration: string;
  source: string;
  sourceId?: string;
  isLocked: boolean;
  lines?: JournalEntryLine[];
}

interface TrialBalanceRow {
  accountId: string;
  code: string;
  name: string;
  type: string;
  debitBalancePaise: number;
  creditBalancePaise: number;
  debitBalanceFormatted: string;
  creditBalanceFormatted: string;
}

interface TrialBalanceResponse {
  rows: TrialBalanceRow[];
  totalDebitPaise: number;
  totalCreditPaise: number;
  totalDebitFormatted: string;
  totalCreditFormatted: string;
  isBalanced: boolean;
}

interface IncomeExpenditureResponse {
  incomeItems: Array<{ code: string; name: string; amountPaise: number; amountFormatted: string }>;
  expenseItems: Array<{ code: string; name: string; amountPaise: number; amountFormatted: string }>;
  totalIncomePaise: number;
  totalExpensePaise: number;
  totalIncomeFormatted: string;
  totalExpenseFormatted: string;
  netSurplusPaise: number;
  netSurplusFormatted: string;
}

interface BalanceSheetResponse {
  assetItems: Array<{ code: string; name: string; amountPaise: number; amountFormatted: string }>;
  liabilityItems: Array<{ code: string; name: string; amountPaise: number; amountFormatted: string }>;
  equityItems: Array<{ code: string; name: string; amountPaise: number; amountFormatted: string }>;
  totalAssetsPaise: number;
  totalLiabilitiesPaise: number;
  totalEquityPaise: number;
  totalAssetsFormatted: string;
  totalLiabilitiesFormatted: string;
  totalEquityFormatted: string;
  totalLiabilitiesAndEquityFormatted: string;
  isBalanced: boolean;
}

interface Vendor {
  id: string;
  name: string;
  category: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  gstin?: string;
}

interface PurchaseBill {
  id: string;
  vendorId: string;
  vendorName?: string;
  billNumber: string;
  billDate: string;
  dueDate: string;
  amountPaise: number;
  amountFormatted?: string;
  category: string;
  description?: string;
  status: 'draft' | 'submitted' | 'approved' | 'paid' | 'rejected';
}

interface BudgetRow {
  id: string;
  accountId: string;
  accountName?: string;
  accountCode?: string;
  allocatedPaise: number;
  spentPaise: number;
  allocatedFormatted: string;
  spentFormatted: string;
  variancePaise: number;
  varianceFormatted: string;
  percentageUsed: number;
}

export function Accounts() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<'chart' | 'journals' | 'statements' | 'bills' | 'budgets'>('statements');
  const [statementSubTab, setStatementSubTab] = useState<'tb' | 'ie' | 'bs'>('tb');

  // Modals
  const [newJournalModalOpen, setNewJournalModalOpen] = useState(false);
  const [newAccountModalOpen, setNewAccountModalOpen] = useState(false);
  const [newBillModalOpen, setNewBillModalOpen] = useState(false);

  // New Journal Entry Form State
  const [jEntryDate, setJEntryDate] = useState(new Date().toISOString().split('T')[0]);
  const [jNarration, setJNarration] = useState('');
  const [jLines, setJLines] = useState<Array<{ accountId: string; entryType: 'debit' | 'credit'; amountInr: string }>>([
    { accountId: '', entryType: 'debit', amountInr: '' },
    { accountId: '', entryType: 'credit', amountInr: '' },
  ]);
  const [jSubmitting, setJSubmitting] = useState(false);

  // New Account Form State
  const [accCode, setAccCode] = useState('');
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<'asset' | 'liability' | 'equity' | 'income' | 'expense'>('expense');
  const [accOpeningInr, setAccOpeningInr] = useState('0');

  // New Vendor Bill State
  const [billVendorId, setBillVendorId] = useState('');
  const [billNumber, setBillNumber] = useState('');
  const [billDate, setBillDate] = useState(new Date().toISOString().split('T')[0]);
  const [billDueDate, setBillDueDate] = useState('');
  const [billAmountInr, setBillAmountInr] = useState('');
  const [billCategory, setBillCategory] = useState('stationery');
  const [billDescription, setBillDescription] = useState('');

  // Queries
  const { data: chartData, isLoading: chartLoading } = useQuery({
    queryKey: ['accounts', 'chart'],
    queryFn: () => api.get<ChartAccount[]>('/api/accounts/chart'),
  });

  const { data: journalsData, isLoading: journalsLoading } = useQuery({
    queryKey: ['accounts', 'journals'],
    queryFn: () => api.get<JournalEntry[]>('/api/accounts/journals'),
  });

  const { data: trialBalance, isLoading: tbLoading } = useQuery({
    queryKey: ['accounts', 'trial-balance'],
    queryFn: () => api.get<TrialBalanceResponse>('/api/accounts/trial-balance'),
  });

  const { data: incomeExp } = useQuery({
    queryKey: ['accounts', 'income-expenditure'],
    queryFn: () => api.get<IncomeExpenditureResponse>('/api/accounts/income-expenditure'),
  });

  const { data: balanceSheet } = useQuery({
    queryKey: ['accounts', 'balance-sheet'],
    queryFn: () => api.get<BalanceSheetResponse>('/api/accounts/balance-sheet'),
  });

  const { data: vendorsData } = useQuery({
    queryKey: ['accounts', 'vendors'],
    queryFn: () => api.get<Vendor[]>('/api/accounts/vendors'),
  });

  const { data: billsData, isLoading: billsLoading } = useQuery({
    queryKey: ['accounts', 'bills'],
    queryFn: () => api.get<PurchaseBill[]>('/api/accounts/bills'),
  });

  const { data: budgetsData, isLoading: budgetsLoading } = useQuery({
    queryKey: ['accounts', 'budgets'],
    queryFn: () => api.get<BudgetRow[]>('/api/accounts/budgets'),
  });

  // Calculate live journal entry totals
  const totalJournalDebitInr = jLines
    .filter((l) => l.entryType === 'debit')
    .reduce((sum, l) => sum + (parseFloat(l.amountInr) || 0), 0);
  const totalJournalCreditInr = jLines
    .filter((l) => l.entryType === 'credit')
    .reduce((sum, l) => sum + (parseFloat(l.amountInr) || 0), 0);
  const isJournalBalanced =
    Math.round(totalJournalDebitInr * 100) === Math.round(totalJournalCreditInr * 100) &&
    totalJournalDebitInr > 0;

  const handleAddJournalLine = () => {
    setJLines((prev) => [...prev, { accountId: '', entryType: 'debit', amountInr: '' }]);
  };

  const handleRemoveJournalLine = (idx: number) => {
    if (jLines.length <= 2) return;
    setJLines((prev) => prev.filter((_, i) => i !== idx));
  };

  const handlePostJournal = async () => {
    if (!isJournalBalanced) {
      alert('Journal entry must balance: Debits must equal Credits!');
      return;
    }
    if (!jNarration.trim()) {
      alert('Narration is required for audit trail.');
      return;
    }
    for (const line of jLines) {
      if (!line.accountId) {
        alert('All lines must have an account selected.');
        return;
      }
    }

    setJSubmitting(true);
    try {
      await api.post('/api/accounts/journals', {
        entryDate: jEntryDate,
        narration: jNarration,
        source: 'manual',
        lines: jLines.map((l) => ({
          accountId: l.accountId,
          entryType: l.entryType,
          amountPaise: Math.round(parseFloat(l.amountInr) * 100),
        })),
      });

      setNewJournalModalOpen(false);
      setJNarration('');
      setJLines([
        { accountId: '', entryType: 'debit', amountInr: '' },
        { accountId: '', entryType: 'credit', amountInr: '' },
      ]);
      qc.invalidateQueries({ queryKey: ['accounts'] });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to post journal entry');
    } finally {
      setJSubmitting(false);
    }
  };

  const handleCreateAccount = async () => {
    if (!accCode || !accName) return;
    try {
      await api.post('/api/accounts/chart', {
        code: accCode,
        name: accName,
        type: accType,
        openingBalancePaise: Math.round((parseFloat(accOpeningInr) || 0) * 100),
      });
      setNewAccountModalOpen(false);
      setAccCode('');
      setAccName('');
      setAccOpeningInr('0');
      qc.invalidateQueries({ queryKey: ['accounts', 'chart'] });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to create account');
    }
  };

  const handleCreateBill = async () => {
    if (!billVendorId || !billNumber || !billAmountInr) return;
    try {
      await api.post('/api/accounts/bills', {
        vendorId: billVendorId,
        billNumber,
        billDate,
        dueDate: billDueDate || billDate,
        amountPaise: Math.round(parseFloat(billAmountInr) * 100),
        category: billCategory,
        description: billDescription,
      });
      setNewBillModalOpen(false);
      setBillNumber('');
      setBillAmountInr('');
      setBillDescription('');
      qc.invalidateQueries({ queryKey: ['accounts', 'bills'] });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to record purchase bill');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Double-Entry Accounts & Bookkeeping"
        description="General ledger explorer, automated double-entry journal vouchers, trial balance matrix, income & expenditure, balance sheet, and vendor bills."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setNewAccountModalOpen(true)}
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              New Account
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setNewJournalModalOpen(true)}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 mr-1" />
              Post Journal Voucher
            </Button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="border-b border-[var(--hairline)] flex gap-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('statements')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'statements'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Scale className="w-4 h-4" />
          Financial Statements
        </button>
        <button
          onClick={() => setActiveTab('journals')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'journals'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          Journal Book
        </button>
        <button
          onClick={() => setActiveTab('chart')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'chart'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Building className="w-4 h-4" />
          Chart of Accounts
        </button>
        <button
          onClick={() => setActiveTab('bills')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'bills'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Receipt className="w-4 h-4" />
          Vendor Bills
        </button>
        <button
          onClick={() => setActiveTab('budgets')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'budgets'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          Budgets & Variance
        </button>
      </div>

      {/* TAB 1: FINANCIAL STATEMENTS */}
      {activeTab === 'statements' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-3">
            <div className="flex gap-2">
              <Button
                variant={statementSubTab === 'tb' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setStatementSubTab('tb')}
              >
                Trial Balance
              </Button>
              <Button
                variant={statementSubTab === 'ie' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setStatementSubTab('ie')}
              >
                Income & Expenditure
              </Button>
              <Button
                variant={statementSubTab === 'bs' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setStatementSubTab('bs')}
              >
                Balance Sheet
              </Button>
            </div>
            {statementSubTab === 'tb' && trialBalance && (
              <Badge tone={trialBalance.isBalanced ? 'forest' : 'oxblood'}>
                {trialBalance.isBalanced ? 'TRIAL BALANCE BALANCED' : 'UNBALANCED VARIANCE'}
              </Badge>
            )}
          </div>

          {/* Trial Balance Sub-tab */}
          {statementSubTab === 'tb' && (
            <Card className="border border-[var(--hairline)] overflow-hidden">
              {tbLoading ? (
                <div className="py-12 flex justify-center">
                  <Spinner label="Computing Trial Balance matrix…" />
                </div>
              ) : trialBalance?.rows && trialBalance.rows.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)] font-semibold uppercase tracking-wider">
                        <th className="p-3">Code</th>
                        <th className="p-3">Account Head</th>
                        <th className="p-3">Classification</th>
                        <th className="p-3 text-right">Debit Balance</th>
                        <th className="p-3 text-right">Credit Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--hairline)]">
                      {trialBalance.rows.map((row) => (
                        <tr key={row.accountId} className="hover:bg-[var(--paper)]/50">
                          <td className="p-3 font-mono font-medium">{row.code}</td>
                          <td className="p-3 font-semibold text-[var(--ink)]">{row.name}</td>
                          <td className="p-3 uppercase text-[11px] text-[var(--muted-ink)]">{row.type}</td>
                          <td className="p-3 text-right font-mono font-medium">
                            {row.debitBalancePaise > 0 ? row.debitBalanceFormatted : '—'}
                          </td>
                          <td className="p-3 text-right font-mono font-medium">
                            {row.creditBalancePaise > 0 ? row.creditBalanceFormatted : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-[var(--ink)] bg-[var(--paper)] font-bold text-xs">
                        <td colSpan={3} className="p-3 text-right uppercase tracking-wider">
                          Total Balances
                        </td>
                        <td className="p-3 text-right font-mono text-sm text-[var(--ink)]">
                          {trialBalance.totalDebitFormatted}
                        </td>
                        <td className="p-3 text-right font-mono text-sm text-[var(--ink)]">
                          {trialBalance.totalCreditFormatted}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ) : (
                <EmptyState title="No Ledger Postings" description="Post journal entries to generate the trial balance." />
              )}
            </Card>
          )}

          {/* Income & Expenditure Sub-tab */}
          {statementSubTab === 'ie' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Income */}
              <Card className="border border-[var(--hairline)] p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-2">
                  <h3 className="font-display font-semibold text-base text-emerald-800">
                    Operating Revenues (Income)
                  </h3>
                  <span className="font-mono font-bold text-emerald-800 text-sm">
                    {incomeExp?.totalIncomeFormatted ?? '₹0.00'}
                  </span>
                </div>
                <div className="space-y-2 text-xs">
                  {incomeExp?.incomeItems.map((inc) => (
                    <div key={inc.code} className="flex justify-between py-1.5 border-b border-[var(--hairline)]/50">
                      <div>
                        <span className="font-semibold text-[var(--ink)]">{inc.name}</span>
                        <span className="text-[var(--muted-ink)] font-mono ml-2">({inc.code})</span>
                      </div>
                      <span className="font-mono font-medium">{inc.amountFormatted}</span>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Expenditure */}
              <Card className="border border-[var(--hairline)] p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-2">
                  <h3 className="font-display font-semibold text-base text-[var(--oxblood)]">
                    Operating Expenses
                  </h3>
                  <span className="font-mono font-bold text-[var(--oxblood)] text-sm">
                    {incomeExp?.totalExpenseFormatted ?? '₹0.00'}
                  </span>
                </div>
                <div className="space-y-2 text-xs">
                  {incomeExp?.expenseItems.map((exp) => (
                    <div key={exp.code} className="flex justify-between py-1.5 border-b border-[var(--hairline)]/50">
                      <div>
                        <span className="font-semibold text-[var(--ink)]">{exp.name}</span>
                        <span className="text-[var(--muted-ink)] font-mono ml-2">({exp.code})</span>
                      </div>
                      <span className="font-mono font-medium">{exp.amountFormatted}</span>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Net Surplus / Deficit Callout */}
              <div className="md:col-span-2">
                <Card className="p-4 border border-[var(--hairline)] bg-[var(--paper)] flex items-center justify-between">
                  <div>
                    <span className="text-xs uppercase tracking-wider text-[var(--muted-ink)] font-semibold">
                      Net Operating Result
                    </span>
                    <div className="text-xl font-bold font-mono mt-0.5 text-[var(--ink)]">
                      {incomeExp?.netSurplusFormatted ?? '₹0.00'}{' '}
                      <span className="text-xs font-normal text-[var(--muted-ink)] font-sans">
                        {(incomeExp?.netSurplusPaise ?? 0) >= 0 ? '(Operating Surplus)' : '(Operating Deficit)'}
                      </span>
                    </div>
                  </div>
                  <Badge tone={(incomeExp?.netSurplusPaise ?? 0) >= 0 ? 'forest' : 'oxblood'}>
                    {(incomeExp?.netSurplusPaise ?? 0) >= 0 ? 'SURPLUS' : 'DEFICIT'}
                  </Badge>
                </Card>
              </div>
            </div>
          )}

          {/* Balance Sheet Sub-tab */}
          {statementSubTab === 'bs' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Assets */}
              <Card className="border border-[var(--hairline)] p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-2">
                  <h3 className="font-display font-semibold text-base text-[var(--ink)]">
                    Application of Funds (Assets)
                  </h3>
                  <span className="font-mono font-bold text-[var(--ink)] text-sm">
                    {balanceSheet?.totalAssetsFormatted ?? '₹0.00'}
                  </span>
                </div>
                <div className="space-y-2 text-xs">
                  {balanceSheet?.assetItems.map((item) => (
                    <div key={item.code} className="flex justify-between py-1.5 border-b border-[var(--hairline)]/50">
                      <div>
                        <span className="font-semibold text-[var(--ink)]">{item.name}</span>
                        <span className="text-[var(--muted-ink)] font-mono ml-2">({item.code})</span>
                      </div>
                      <span className="font-mono font-medium">{item.amountFormatted}</span>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Liabilities & Equity */}
              <Card className="border border-[var(--hairline)] p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-2">
                  <h3 className="font-display font-semibold text-base text-[var(--ink)]">
                    Sources of Funds (Capital & Liabilities)
                  </h3>
                  <span className="font-mono font-bold text-[var(--ink)] text-sm">
                    {balanceSheet?.totalLiabilitiesAndEquityFormatted ?? '₹0.00'}
                  </span>
                </div>
                <div className="space-y-3 text-xs">
                  <div>
                    <div className="font-semibold uppercase tracking-wider text-[11px] text-[var(--muted-ink)] mb-1">
                      Capital & Reserves
                    </div>
                    {balanceSheet?.equityItems.map((item) => (
                      <div key={item.code} className="flex justify-between py-1 border-b border-[var(--hairline)]/30">
                        <span>{item.name}</span>
                        <span className="font-mono">{item.amountFormatted}</span>
                      </div>
                    ))}
                  </div>

                  <div>
                    <div className="font-semibold uppercase tracking-wider text-[11px] text-[var(--muted-ink)] mb-1">
                      Current & Long-term Liabilities
                    </div>
                    {balanceSheet?.liabilityItems.map((item) => (
                      <div key={item.code} className="flex justify-between py-1 border-b border-[var(--hairline)]/30">
                        <span>{item.name}</span>
                        <span className="font-mono">{item.amountFormatted}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: JOURNAL BOOK */}
      {activeTab === 'journals' && (
        <Card className="border border-[var(--hairline)] overflow-hidden">
          <div className="p-4 border-b border-[var(--hairline)] flex items-center justify-between">
            <div>
              <h3 className="font-display font-semibold text-sm text-[var(--ink)]">
                General Journal Register
              </h3>
              <p className="text-xs text-[var(--muted-ink)]">
                Sequential chronological vouchers with immutable double-entry invariant verification.
              </p>
            </div>
          </div>

          {journalsLoading ? (
            <div className="py-12 flex justify-center">
              <Spinner label="Loading journal entries…" />
            </div>
          ) : journalsData && journalsData.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)] font-semibold uppercase tracking-wider">
                    <th className="p-3">Entry No</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Narration / Description</th>
                    <th className="p-3">Source Origin</th>
                    <th className="p-3">Source Reference</th>
                    <th className="p-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {journalsData.map((j) => (
                    <tr key={j.id} className="hover:bg-[var(--paper)]/50">
                      <td className="p-3 font-mono font-bold text-[var(--ink)]">{j.entryNumber}</td>
                      <td className="p-3 font-mono">{j.entryDate}</td>
                      <td className="p-3 font-medium text-[var(--ink)]">{j.narration}</td>
                      <td className="p-3 uppercase text-[11px] font-mono text-[var(--muted-ink)]">
                        {j.source.replace('_', ' ')}
                      </td>
                      <td className="p-3 font-mono text-[11px] text-[var(--muted-ink)]">{j.sourceId ?? '—'}</td>
                      <td className="p-3 text-center">
                        <Badge tone={j.isLocked ? 'neutral' : 'outline'}>
                          {j.isLocked ? 'POSTED & LOCKED' : 'POSTED'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No Journal Entries" description="No financial transactions recorded yet." />
          )}
        </Card>
      )}

      {/* TAB 3: CHART OF ACCOUNTS */}
      {activeTab === 'chart' && (
        <Card className="border border-[var(--hairline)] overflow-hidden">
          <div className="p-4 border-b border-[var(--hairline)] flex items-center justify-between">
            <div>
              <h3 className="font-display font-semibold text-sm text-[var(--ink)]">
                Institutional Chart of Accounts
              </h3>
              <p className="text-xs text-[var(--muted-ink)]">
                General ledger structure complying with standard educational accounting norms.
              </p>
            </div>
          </div>

          {chartLoading ? (
            <div className="py-12 flex justify-center">
              <Spinner label="Loading accounts…" />
            </div>
          ) : chartData && chartData.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)] font-semibold uppercase tracking-wider">
                    <th className="p-3">Account Code</th>
                    <th className="p-3">Account Name</th>
                    <th className="p-3">Classification</th>
                    <th className="p-3 text-right">Net Balance</th>
                    <th className="p-3 text-center">Type</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {chartData.map((acc) => (
                    <tr key={acc.id} className="hover:bg-[var(--paper)]/50">
                      <td className="p-3 font-mono font-bold text-[var(--ink)]">{acc.code}</td>
                      <td className="p-3 font-medium text-[var(--ink)]">{acc.name}</td>
                      <td className="p-3 uppercase font-mono text-[11px] text-[var(--muted-ink)]">{acc.type}</td>
                      <td className="p-3 text-right font-mono font-medium">
                        {acc.netBalanceFormatted ?? `₹${(acc.balancePaise / 100).toFixed(2)}`}
                      </td>
                      <td className="p-3 text-center">
                        <Badge tone={acc.isSystem ? 'neutral' : 'outline'}>
                          {acc.isSystem ? 'System Head' : 'Custom'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No Accounts Found" description="The chart of accounts is currently empty." />
          )}
        </Card>
      )}

      {/* TAB 4: VENDOR BILLS */}
      {activeTab === 'bills' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <span className="text-xs text-[var(--muted-ink)]">
              Manage school suppliers, educational publishers, and vendor invoices.
            </span>
            <Button variant="primary" size="sm" onClick={() => setNewBillModalOpen(true)}>
              <Plus className="w-3.5 h-3.5 mr-1" />
              Record Vendor Bill
            </Button>
          </div>

          <Card className="border border-[var(--hairline)] overflow-hidden">
            {billsLoading ? (
              <div className="py-12 flex justify-center">
                <Spinner label="Loading purchase bills…" />
              </div>
            ) : billsData && billsData.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)] font-semibold uppercase tracking-wider">
                      <th className="p-3">Bill No</th>
                      <th className="p-3">Vendor</th>
                      <th className="p-3">Category</th>
                      <th className="p-3">Bill Date</th>
                      <th className="p-3">Due Date</th>
                      <th className="p-3 text-right">Amount</th>
                      <th className="p-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--hairline)]">
                    {billsData.map((b) => (
                      <tr key={b.id} className="hover:bg-[var(--paper)]/50">
                        <td className="p-3 font-mono font-bold text-[var(--ink)]">{b.billNumber}</td>
                        <td className="p-3 font-medium text-[var(--ink)]">{b.vendorName ?? 'Vendor'}</td>
                        <td className="p-3 uppercase text-[11px] font-mono text-[var(--muted-ink)]">
                          {b.category.replace('_', ' ')}
                        </td>
                        <td className="p-3 font-mono">{b.billDate}</td>
                        <td className="p-3 font-mono">{b.dueDate}</td>
                        <td className="p-3 text-right font-mono font-bold">
                          {b.amountFormatted ?? `₹${(b.amountPaise / 100).toFixed(2)}`}
                        </td>
                        <td className="p-3 text-center">
                          <Badge tone={b.status === 'paid' ? 'forest' : 'brass'}>
                            {b.status.toUpperCase()}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No Purchase Bills" description="No supplier or vendor purchase bills logged." />
            )}
          </Card>
        </div>
      )}

      {/* TAB 5: BUDGETS & VARIANCE */}
      {activeTab === 'budgets' && (
        <Card className="border border-[var(--hairline)] overflow-hidden">
          <div className="p-4 border-b border-[var(--hairline)]">
            <h3 className="font-display font-semibold text-sm text-[var(--ink)]">
              Departmental Budget vs Actual Variance
            </h3>
            <p className="text-xs text-[var(--muted-ink)]">
              Academic year allocations tracked against actual expense vouchers.
            </p>
          </div>

          {budgetsLoading ? (
            <div className="py-12 flex justify-center">
              <Spinner label="Loading budgets…" />
            </div>
          ) : budgetsData && budgetsData.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)] font-semibold uppercase tracking-wider">
                    <th className="p-3">Account Code</th>
                    <th className="p-3">Expense Head</th>
                    <th className="p-3 text-right">Allocated Budget</th>
                    <th className="p-3 text-right">Actual Spent</th>
                    <th className="p-3 text-right">Available Surplus</th>
                    <th className="p-3 text-center">Utilization</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {budgetsData.map((bg) => (
                    <tr key={bg.id} className="hover:bg-[var(--paper)]/50">
                      <td className="p-3 font-mono font-medium">{bg.accountCode}</td>
                      <td className="p-3 font-semibold text-[var(--ink)]">{bg.accountName}</td>
                      <td className="p-3 text-right font-mono font-medium">{bg.allocatedFormatted}</td>
                      <td className="p-3 text-right font-mono font-medium text-[var(--oxblood)]">
                        {bg.spentFormatted}
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-emerald-800">
                        {bg.varianceFormatted}
                      </td>
                      <td className="p-3 text-center font-mono">
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-20 bg-[var(--paper)] rounded-full h-2 overflow-hidden border border-[var(--hairline)]">
                            <div
                              className="h-full bg-[var(--brass)]"
                              style={{ width: `${Math.min(bg.percentageUsed, 100)}%` }}
                            />
                          </div>
                          <span>{bg.percentageUsed}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No Budgets Configured" description="Configure departmental budgets to track spending variances." />
          )}
        </Card>
      )}

      {/* NEW JOURNAL ENTRY MODAL */}
      <Modal
        open={newJournalModalOpen}
        onOpenChange={setNewJournalModalOpen}
        title="Post Double-Entry Journal Voucher"
        description="Every voucher enforces the strict invariant: Total Debits must equal Total Credits."
        wide
        footer={
          <div className="flex justify-between items-center w-full">
            <div className="text-xs font-mono flex items-center gap-3">
              <span>Debits: ₹{totalJournalDebitInr.toFixed(2)}</span>
              <span>Credits: ₹{totalJournalCreditInr.toFixed(2)}</span>
              <span
                className={`font-semibold ${
                  isJournalBalanced ? 'text-emerald-700' : 'text-[var(--oxblood)]'
                }`}
              >
                {isJournalBalanced ? '✓ Balanced' : '✗ Unbalanced'}
              </span>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setNewJournalModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={!isJournalBalanced}
                loading={jSubmitting}
                onClick={handlePostJournal}
              >
                Post Entry
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <Field id="j-date" label="Voucher Date" required>
              <Input
                id="j-date"
                type="date"
                value={jEntryDate}
                onChange={(e) => setJEntryDate(e.target.value)}
              />
            </Field>

            <Field id="j-narration" label="Narration / Explanation" required>
              <Input
                id="j-narration"
                placeholder="e.g. Bank charges debited for quarterly processing"
                value={jNarration}
                onChange={(e) => setJNarration(e.target.value)}
              />
            </Field>
          </div>

          <div className="space-y-2 border-t border-[var(--hairline)] pt-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-ink)]">
                Voucher Lines
              </span>
              <Button variant="outline" size="sm" onClick={handleAddJournalLine} className="text-xs h-7 px-2">
                <Plus className="w-3 h-3 mr-1" />
                Add Line
              </Button>
            </div>

            <div className="space-y-2">
              {jLines.map((line, idx) => (
                <div key={idx} className="flex gap-2 items-center">
                  <div className="flex-1">
                    <Select
                      value={line.accountId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setJLines((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, accountId: val } : l))
                        );
                      }}
                    >
                      <option value="">Select Account Head…</option>
                      {chartData?.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.code} - {acc.name} ({acc.type.toUpperCase()})
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="w-28">
                    <Select
                      value={line.entryType}
                      onChange={(e) => {
                        const val = e.target.value as 'debit' | 'credit';
                        setJLines((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, entryType: val } : l))
                        );
                      }}
                    >
                      <option value="debit">DEBIT (Dr)</option>
                      <option value="credit">CREDIT (Cr)</option>
                    </Select>
                  </div>

                  <div className="w-32">
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="Amount ₹"
                      value={line.amountInr}
                      onChange={(e) => {
                        const val = e.target.value;
                        setJLines((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, amountInr: val } : l))
                        );
                      }}
                    />
                  </div>

                  {jLines.length > 2 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveJournalLine(idx)}
                      className="text-[var(--oxblood)] px-2"
                    >
                      ✕
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      {/* NEW ACCOUNT HEAD MODAL */}
      <Modal
        open={newAccountModalOpen}
        onOpenChange={setNewAccountModalOpen}
        title="Create Ledger Account Head"
        description="Add a new account to the institutional chart of accounts"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setNewAccountModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleCreateAccount}>
              Create Account
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <Field id="acc-code" label="Account Code (e.g. 1003, 5006)" required>
            <Input
              id="acc-code"
              placeholder="e.g. 5006"
              value={accCode}
              onChange={(e) => setAccCode(e.target.value)}
            />
          </Field>

          <Field id="acc-name" label="Account Head Name" required>
            <Input
              id="acc-name"
              placeholder="e.g. Software & Cloud Subscriptions"
              value={accName}
              onChange={(e) => setAccName(e.target.value)}
            />
          </Field>

          <Field id="acc-type" label="Classification" required>
            <Select
              id="acc-type"
              value={accType}
              onChange={(e) => setAccType(e.target.value as ChartAccount['type'])}
            >
              <option value="asset">Asset (Normal: Debit)</option>
              <option value="liability">Liability (Normal: Credit)</option>
              <option value="equity">Equity / Corpus (Normal: Credit)</option>
              <option value="income">Income / Revenue (Normal: Credit)</option>
              <option value="expense">Expense (Normal: Debit)</option>
            </Select>
          </Field>

          <Field id="acc-opening" label="Opening Balance (₹)">
            <Input
              id="acc-opening"
              type="number"
              step="0.01"
              value={accOpeningInr}
              onChange={(e) => setAccOpeningInr(e.target.value)}
            />
          </Field>
        </div>
      </Modal>

      {/* NEW VENDOR BILL MODAL */}
      <Modal
        open={newBillModalOpen}
        onOpenChange={setNewBillModalOpen}
        title="Record Supplier / Purchase Bill"
        description="Enter invoice received from an institutional vendor"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setNewBillModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleCreateBill}>
              Save Bill
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <Field id="bill-vendor" label="Select Vendor" required>
            <Select
              id="bill-vendor"
              value={billVendorId}
              onChange={(e) => setBillVendorId(e.target.value)}
            >
              <option value="">Select Vendor…</option>
              {vendorsData?.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} ({v.category})
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field id="bill-num" label="Bill / Invoice Number" required>
              <Input
                id="bill-num"
                placeholder="e.g. INV-2026-009"
                value={billNumber}
                onChange={(e) => setBillNumber(e.target.value)}
              />
            </Field>

            <Field id="bill-amount" label="Invoice Total (₹)" required>
              <Input
                id="bill-amount"
                type="number"
                step="0.01"
                placeholder="e.g. 45000.00"
                value={billAmountInr}
                onChange={(e) => setBillAmountInr(e.target.value)}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Field id="bill-date" label="Bill Date" required>
              <Input
                id="bill-date"
                type="date"
                value={billDate}
                onChange={(e) => setBillDate(e.target.value)}
              />
            </Field>

            <Field id="bill-due" label="Payment Due Date">
              <Input
                id="bill-due"
                type="date"
                value={billDueDate}
                onChange={(e) => setBillDueDate(e.target.value)}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Field id="bill-cat" label="Expense Category" required>
              <Select
                id="bill-cat"
                value={billCategory}
                onChange={(e) => setBillCategory(e.target.value)}
              >
                <option value="stationery">Printing & Stationery</option>
                <option value="bus_fuel">Bus Fuel & Fleet</option>
                <option value="lab_supplies">Lab Supplies</option>
                <option value="utilities">Utilities & Maintenance</option>
              </Select>
            </Field>

            <Field id="bill-desc" label="Description / Items">
              <Input
                id="bill-desc"
                placeholder="e.g. 10 reams A4 paper, 50 markers"
                value={billDescription}
                onChange={(e) => setBillDescription(e.target.value)}
              />
            </Field>
          </div>
        </div>
      </Modal>
    </div>
  );
}
