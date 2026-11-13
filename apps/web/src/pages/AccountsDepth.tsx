import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CreditCard,
  Scale,
  RefreshCw,
  Download,
  FileSpreadsheet,
  TrendingDown,
} from 'lucide-react';
import { Button, Badge, Spinner } from '@edugex/ui';
import { api } from '../lib/api';

interface BankAccountItem {
  id: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branchName: string;
  currentBalancePaise: number;
  isPrimary: boolean;
}

interface StatementItem {
  id: string;
  transactionDate: string;
  narration: string;
  referenceUtr?: string;
  debitPaise: number;
  creditPaise: number;
  reconciliationStatus: string;
}

interface ChequeItem {
  id: string;
  chequeNumber: string;
  bankName: string;
  amountPaise: number;
  drawerName: string;
  status: 'received' | 'deposited' | 'cleared' | 'bounced';
  receivedDate: string;
  bounceReason?: string;
  bounceChargePaise?: number;
}

interface RefundItem {
  id: string;
  studentName: string;
  admissionNo: string;
  refundType: string;
  amountPaise: number;
  reason: string;
  status: string;
  createdAt: string;
}

export function AccountsDepth() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'reconciliation' | 'cheques' | 'refunds' | 'tally'>('reconciliation');

  // 1. Fetch Bank Accounts
  const { data: accountsData } = useQuery({
    queryKey: ['accounts-depth', 'bank-accounts'],
    queryFn: async () => api.get<{ items: BankAccountItem[] }>('/api/accounts-depth/bank-accounts'),
  });

  // 2. Fetch Bank Statement Transactions
  const { data: stData, isLoading: stLoading } = useQuery({
    queryKey: ['accounts-depth', 'statements'],
    queryFn: async () => api.get<{ items: StatementItem[] }>('/api/accounts-depth/statements'),
  });

  // 3. Fetch Cheque Records
  const { data: chkData } = useQuery({
    queryKey: ['accounts-depth', 'cheques'],
    queryFn: async () => api.get<{ items: ChequeItem[] }>('/api/accounts-depth/cheques'),
  });

  // 4. Fetch Fee Refunds
  const { data: refData } = useQuery({
    queryKey: ['accounts-depth', 'refunds'],
    queryFn: async () => api.get<{ items: RefundItem[] }>('/api/accounts-depth/refunds'),
  });

  // Reconcile Mutation
  const reconcileMutation = useMutation({
    mutationFn: async () => {
      return api.post<{ success: boolean; matchedCount: number; totalEvaluated: number }>(
        '/api/accounts-depth/statements/reconcile',
        {}
      );
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['accounts-depth', 'statements'] });
      alert(`Automated Reconciliation Complete: ${data.matchedCount} of ${data.totalEvaluated} vouchers matched.`);
    },
  });

  // Cheque Action Mutation
  const updateChequeMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: 'deposited' | 'cleared' | 'bounced' }) => {
      return api.put(`/api/accounts-depth/cheques/${id}/status`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts-depth', 'cheques'] });
      alert('Cheque status updated in bank register.');
    },
  });

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-[var(--color-border)] pb-4 gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-serif text-2xl font-bold tracking-tight text-[var(--ink)]">
              Accounts Depth & Financial Treasury
            </h1>
            <Badge tone="brass">Tally Prime & Indian Tax Norms</Badge>
          </div>
          <p className="text-xs text-[var(--muted)] font-mono mt-1">
            Bank Statement Reconciliation · Cheque Register · Caution Deposits · Tally XML · Statutory PF & TDS
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'reconciliation' && (
            <Button
              variant="primary"
              size="sm"
              className="font-mono text-xs"
              onClick={() => reconcileMutation.mutate()}
              disabled={reconcileMutation.isPending}
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1 ${reconcileMutation.isPending ? 'animate-spin' : ''}`} />
              Run Auto-Reconciliation
            </Button>
          )}
        </div>
      </div>

      {/* Institutional Navigation Tabs */}
      <div className="flex border-b border-[var(--color-border)] gap-6 text-xs font-mono">
        <button
          onClick={() => setActiveTab('reconciliation')}
          className={`pb-2.5 flex items-center gap-1.5 transition-colors ${
            activeTab === 'reconciliation'
              ? 'border-b-2 border-[var(--accent)] font-bold text-[var(--ink)]'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Scale className="w-4 h-4" /> Bank Reconciliation (BRS)
        </button>
        <button
          onClick={() => setActiveTab('cheques')}
          className={`pb-2.5 flex items-center gap-1.5 transition-colors ${
            activeTab === 'cheques'
              ? 'border-b-2 border-[var(--accent)] font-bold text-[var(--ink)]'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <CreditCard className="w-4 h-4" /> Cheque Management Register
        </button>
        <button
          onClick={() => setActiveTab('refunds')}
          className={`pb-2.5 flex items-center gap-1.5 transition-colors ${
            activeTab === 'refunds'
              ? 'border-b-2 border-[var(--accent)] font-bold text-[var(--ink)]'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <TrendingDown className="w-4 h-4" /> Fee Refunds & Caution Deposits
        </button>
        <button
          onClick={() => setActiveTab('tally')}
          className={`pb-2.5 flex items-center gap-1.5 transition-colors ${
            activeTab === 'tally'
              ? 'border-b-2 border-[var(--accent)] font-bold text-[var(--ink)]'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" /> Tally XML & Statutory Tax
        </button>
      </div>

      {/* =========================================================================
          TAB 1: BANK RECONCILIATION
         ========================================================================= */}
      {activeTab === 'reconciliation' && (
        <div className="space-y-6">
          {/* Bank Accounts Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-xs">
            {accountsData?.items?.map((acc) => (
              <div key={acc.id} className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-1.5">
                <div className="flex items-center justify-between">
                  <strong className="text-[var(--ink)] font-sans text-sm">{acc.bankName}</strong>
                  {acc.isPrimary && <Badge tone="forest">PRIMARY OPERATIONAL</Badge>}
                </div>
                <p className="text-[var(--muted)]">A/C: {acc.accountNumber} · IFSC: {acc.ifscCode}</p>
                <div className="pt-2 border-t border-[var(--color-border)] flex justify-between items-center">
                  <span className="text-[var(--muted)]">Cleared Balance:</span>
                  <strong className="text-base text-[var(--ink)]">
                    ₹{(acc.currentBalancePaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </strong>
                </div>
              </div>
            ))}
          </div>

          {/* Statement Inflow/Outflow Ledger */}
          <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
                Bank Statement Inflows & Unreconciled Items
              </h3>
              <span className="text-xs font-mono text-[var(--muted)]">
                Matching against fee payments & vendor expense vouchers
              </span>
            </div>

            {stLoading ? (
              <Spinner label="Loading bank statement transactions..." />
            ) : (
              <div className="overflow-x-auto border border-[var(--color-border)]">
                <table className="w-full text-xs text-left border-collapse font-mono">
                  <thead className="bg-[var(--paper)] border-b border-[var(--color-border)] text-[var(--ink)]">
                    <tr>
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3 font-sans">Narration / UTR Reference</th>
                      <th className="py-2 px-3 text-right">Debit (Dr)</th>
                      <th className="py-2 px-3 text-right">Credit (Cr)</th>
                      <th className="py-2 px-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {stData?.items?.map((tx) => (
                      <tr key={tx.id} className="hover:bg-[var(--paper)]">
                        <td className="py-2 px-3 font-bold">{tx.transactionDate}</td>
                        <td className="py-2 px-3 font-sans">
                          <strong className="block text-[var(--ink)]">{tx.narration}</strong>
                          {tx.referenceUtr && (
                            <span className="text-[11px] text-[var(--muted)] font-mono">
                              UTR: {tx.referenceUtr}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right text-[var(--oxblood)]">
                          {tx.debitPaise > 0 ? `₹${(tx.debitPaise / 100).toFixed(2)}` : '-'}
                        </td>
                        <td className="py-2 px-3 text-right text-[var(--forest)] font-bold">
                          {tx.creditPaise > 0 ? `₹${(tx.creditPaise / 100).toFixed(2)}` : '-'}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <Badge
                            tone={
                              tx.reconciliationStatus === 'matched_receipt'
                                ? 'forest'
                                : tx.reconciliationStatus === 'unmatched'
                                ? 'oxblood'
                                : 'brass'
                            }
                          >
                            {tx.reconciliationStatus.replace('_', ' ').toUpperCase()}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: CHEQUE MANAGEMENT REGISTER
         ========================================================================= */}
      {activeTab === 'cheques' && (
        <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
            <div>
              <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
                Cheque Clearance & Dishonour Register
              </h3>
              <p className="text-xs text-[var(--muted)] font-mono">
                Tracking physical cheques from parents with automated ₹500 bounce charge penalty workflow.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border border-[var(--color-border)]">
            <table className="w-full text-xs text-left border-collapse font-mono">
              <thead className="bg-[var(--paper)] border-b border-[var(--color-border)] text-[var(--ink)]">
                <tr>
                  <th className="py-2 px-3">Cheque No</th>
                  <th className="py-2 px-3">Bank & Drawer</th>
                  <th className="py-2 px-3 text-right">Amount</th>
                  <th className="py-2 px-3">Received On</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {chkData?.items?.map((chk) => (
                  <tr key={chk.id} className="hover:bg-[var(--paper)]">
                    <td className="py-2 px-3 font-bold text-[var(--ink)]">{chk.chequeNumber}</td>
                    <td className="py-2 px-3">
                      <strong>{chk.bankName}</strong> · <span className="text-[var(--muted)]">{chk.drawerName}</span>
                    </td>
                    <td className="py-2 px-3 text-right font-bold">
                      ₹{(chk.amountPaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2 px-3">{chk.receivedDate}</td>
                    <td className="py-2 px-3">
                      <Badge
                        tone={
                          chk.status === 'cleared'
                            ? 'forest'
                            : chk.status === 'bounced'
                            ? 'oxblood'
                            : 'brass'
                        }
                      >
                        {chk.status.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-2 px-3 text-right space-x-1">
                      {chk.status === 'received' && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="font-mono text-[11px] py-1"
                          onClick={() => updateChequeMutation.mutate({ id: chk.id, status: 'cleared' })}
                        >
                          Clear
                        </Button>
                      )}
                      {chk.status === 'received' && (
                        <Button
                          variant="destructive"
                          size="sm"
                          className="font-mono text-[11px] py-1"
                          onClick={() => updateChequeMutation.mutate({ id: chk.id, status: 'bounced' })}
                        >
                          Bounce
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: FEE REFUNDS & ADVANCE LEDGER
         ========================================================================= */}
      {activeTab === 'refunds' && (
        <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
            <div>
              <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
                Caution Deposit & Fee Refund Authorization
              </h3>
              <p className="text-xs text-[var(--muted)] font-mono">
                Principal-authorized refund disbursement following student TC withdrawal or excess payment adjustment.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border border-[var(--color-border)]">
            <table className="w-full text-xs text-left border-collapse font-mono">
              <thead className="bg-[var(--paper)] border-b border-[var(--color-border)] text-[var(--ink)]">
                <tr>
                  <th className="py-2 px-3 font-sans">Student Particulars</th>
                  <th className="py-2 px-3">Refund Type</th>
                  <th className="py-2 px-3 text-right">Amount</th>
                  <th className="py-2 px-3 font-sans">Justification</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {refData?.items?.map((rf) => (
                  <tr key={rf.id} className="hover:bg-[var(--paper)]">
                    <td className="py-2 px-3 font-sans">
                      <strong className="block text-[var(--ink)]">{rf.studentName}</strong>
                      <span className="text-[11px] text-[var(--muted)] font-mono">Adm: {rf.admissionNo}</span>
                    </td>
                    <td className="py-2 px-3">
                      <Badge tone="neutral">{rf.refundType.replace('_', ' ').toUpperCase()}</Badge>
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-[var(--oxblood)]">
                      ₹{(rf.amountPaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2 px-3 font-sans text-[var(--muted)]">{rf.reason}</td>
                    <td className="py-2 px-3">
                      <Badge tone={rf.status === 'approved' ? 'forest' : 'brass'}>
                        {rf.status.toUpperCase()}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: TALLY XML & STATUTORY TAX
         ========================================================================= */}
      {activeTab === 'tally' && (
        <div className="space-y-6">
          {/* Tally Export Box */}
          <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2">
              <div>
                <h3 className="font-serif text-sm font-semibold text-[var(--ink)] font-sans">
                  Tally Prime XML Daybook Export
                </h3>
                <p className="text-xs text-[var(--muted)] font-mono mt-0.5">
                  Export double-entry accounting vouchers directly importable into Tally ERP 9 / Tally Prime.
                </p>
              </div>
              <a href="/api/accounts-depth/tally-export" download="Tally_Daybook_Export.xml">
                <Button variant="primary" size="sm" className="font-mono text-xs">
                  <Download className="w-3.5 h-3.5 mr-1" /> Export Tally XML Vouchers
                </Button>
              </a>
            </div>

            <div className="p-3 bg-[var(--paper)] rounded text-[11px] text-[var(--muted)] space-y-1">
              <p>• Formatted in accordance with Tally XML DTD schema specification.</p>
              <p>• Automatically balances Dr (Bank Account) and Cr (Fee Revenue Accounts).</p>
            </div>
          </div>

          {/* Statutory Tax & Deductions Calculator */}
          <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3 font-mono text-xs">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)] font-sans">
              Indian Payroll Statutory Compliance Parameters
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="border border-[var(--color-border)] p-3 rounded bg-[var(--paper)] space-y-1">
                <strong className="text-[var(--ink)] block font-sans">Employees' Provident Fund (EPF)</strong>
                <p className="text-[var(--muted)]">12% Employee + 12% Employer</p>
                <Badge tone="forest">Wage Ceiling: ₹15,000 / mo</Badge>
              </div>

              <div className="border border-[var(--color-border)] p-3 rounded bg-[var(--paper)] space-y-1">
                <strong className="text-[var(--ink)] block font-sans">Employee State Insurance (ESI)</strong>
                <p className="text-[var(--muted)]">0.75% Employee + 3.25% Employer</p>
                <Badge tone="forest">Wage Ceiling: ₹21,000 / mo</Badge>
              </div>

              <div className="border border-[var(--color-border)] p-3 rounded bg-[var(--paper)] space-y-1">
                <strong className="text-[var(--ink)] block font-sans">TDS (Section 192)</strong>
                <p className="text-[var(--muted)]">New Tax Regime Slabs (Budget 2024)</p>
                <Badge tone="brass">Standard Deduction: ₹75,000</Badge>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
