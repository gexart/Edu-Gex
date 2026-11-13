import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FileText,
  Download,
  Plus,
  Play,
  Calendar,
  Layers,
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

interface PayrollRun {
  id: string;
  month: number;
  year: number;
  workingDays: number;
  totalGrossPaise: number;
  totalDeductionsPaise: number;
  totalNetPaise: number;
  totalGrossFormatted?: string;
  totalDeductionsFormatted?: string;
  totalNetFormatted?: string;
  status: 'draft' | 'approved' | 'disbursed';
  disbursedAt?: string;
  createdAt: string;
}

interface PayslipItem {
  id: string;
  payslipNumber: string;
  staffId: string;
  staffName?: string;
  empCode?: string;
  department?: string;
  daysWorked: number;
  grossPayPaise: number;
  pfDeductionPaise: number;
  esiDeductionPaise: number;
  ptDeductionPaise: number;
  tdsDeductionPaise: number;
  netPayPaise: number;
  grossPayFormatted?: string;
  totalDeductionsFormatted?: string;
  netPayFormatted?: string;
  status: string;
}

interface SalaryStructure {
  id: string;
  staffId: string;
  staffName?: string;
  empCode?: string;
  designation?: string;
  basicPaise: number;
  daPaise: number;
  hraPaise: number;
  allowancesPaise: number;
  pfApplicable: boolean;
  esiApplicable: boolean;
  ptApplicable: boolean;
  tdsMonthlyPaise: number;
  grossPaise?: number;
  grossFormatted?: string;
}

interface StaffLookupItem {
  id: string;
  name: string;
  empCode: string;
  designation?: string;
}

export function Payroll() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<'runs' | 'payslips' | 'structures'>('runs');

  // Modals
  const [generateRunModalOpen, setGenerateRunModalOpen] = useState(false);
  const [newStructureModalOpen, setNewStructureModalOpen] = useState(false);
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);

  // Generate Run Form State
  const [runMonth, setRunMonth] = useState<number>(new Date().getMonth() + 1);
  const [runYear, setRunYear] = useState<number>(new Date().getFullYear());
  const [runWorkingDays, setRunWorkingDays] = useState<number>(30);

  // New Structure Form State
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [structBasicInr, setStructBasicInr] = useState('35000');
  const [structDaInr, setStructDaInr] = useState('10000');
  const [structHraInr, setStructHraInr] = useState('12000');
  const [structAllowancesInr, setStructAllowancesInr] = useState('5000');
  const [structPf, setStructPf] = useState(true);
  const [structEsi, setStructEsi] = useState(false);
  const [structPt, setStructPt] = useState(true);
  const [structTdsInr, setStructTdsInr] = useState('1500');

  // Queries
  const { data: runsData, isLoading: runsLoading } = useQuery({
    queryKey: ['payroll', 'runs'],
    queryFn: () => api.get<PayrollRun[]>('/api/payroll/runs'),
  });

  const { data: payslipsData, isLoading: payslipsLoading } = useQuery({
    queryKey: ['payroll', 'payslips'],
    queryFn: () => api.get<PayslipItem[]>('/api/payroll/payslips'),
  });

  const { data: structuresData, isLoading: structuresLoading } = useQuery({
    queryKey: ['payroll', 'structures'],
    queryFn: () => api.get<SalaryStructure[]>('/api/payroll/structures'),
  });

  const { data: staffList } = useQuery({
    queryKey: ['staff', 'list'],
    queryFn: () => api.get<{ items: StaffLookupItem[] }>('/api/staff?limit=50'),
  });

  const handleGenerateRun = async () => {
    setActionInProgress('generate');
    try {
      await api.post('/api/payroll/runs/generate', {
        month: Number(runMonth),
        year: Number(runYear),
        workingDays: Number(runWorkingDays),
      });
      setGenerateRunModalOpen(false);
      qc.invalidateQueries({ queryKey: ['payroll'] });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to generate payroll run');
    } finally {
      setActionInProgress(null);
    }
  };

  const handleApproveRun = async (runId: string) => {
    setActionInProgress(runId);
    try {
      await api.post(`/api/payroll/runs/${runId}/approve`);
      qc.invalidateQueries({ queryKey: ['payroll'] });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to approve payroll run');
    } finally {
      setActionInProgress(null);
    }
  };

  const handleDisburseRun = async (runId: string) => {
    setActionInProgress(runId);
    try {
      await api.post(`/api/payroll/runs/${runId}/disburse`);
      qc.invalidateQueries({ queryKey: ['payroll'] });
      qc.invalidateQueries({ queryKey: ['accounts'] });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to disburse payroll run');
    } finally {
      setActionInProgress(null);
    }
  };

  const handleCreateStructure = async () => {
    if (!selectedStaffId) return;
    try {
      await api.post('/api/payroll/structures', {
        staffId: selectedStaffId,
        basicPaise: Math.round(parseFloat(structBasicInr) * 100),
        daPaise: Math.round(parseFloat(structDaInr) * 100),
        hraPaise: Math.round(parseFloat(structHraInr) * 100),
        allowancesPaise: Math.round(parseFloat(structAllowancesInr) * 100),
        pfApplicable: structPf,
        esiApplicable: structEsi,
        ptApplicable: structPt,
        tdsMonthlyPaise: Math.round(parseFloat(structTdsInr) * 100),
        effectiveDate: new Date().toISOString().split('T')[0],
      });
      setNewStructureModalOpen(false);
      qc.invalidateQueries({ queryKey: ['payroll', 'structures'] });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to save salary structure');
    }
  };

  const monthNames = [
    '',
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff Payroll & Indian Statutory Deductions"
        description="Monthly payroll runs, attendance-linked pro-rata salary computation, EPF (12%), ESI (0.75%), PT (₹200), TDS, automated journal disbursement, and pure-JS PDF payslips."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setNewStructureModalOpen(true)}
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              Configure Salary Structure
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setGenerateRunModalOpen(true)}
            >
              <Play className="w-3.5 h-3.5 mr-1" />
              Process Monthly Payroll Run
            </Button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="border-b border-[var(--hairline)] flex gap-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('runs')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'runs'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Calendar className="w-4 h-4" />
          Monthly Payroll Runs
        </button>
        <button
          onClick={() => setActiveTab('payslips')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'payslips'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <FileText className="w-4 h-4" />
          Staff Payslips Ledger
        </button>
        <button
          onClick={() => setActiveTab('structures')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'structures'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Layers className="w-4 h-4" />
          Salary Structure Master
        </button>
      </div>

      {/* TAB 1: PAYROLL RUNS */}
      {activeTab === 'runs' && (
        <Card className="border border-[var(--hairline)] overflow-hidden">
          <div className="p-4 border-b border-[var(--hairline)] flex items-center justify-between">
            <div>
              <h3 className="font-display font-semibold text-sm text-[var(--ink)]">
                Institutional Monthly Payroll Ledger
              </h3>
              <p className="text-xs text-[var(--muted-ink)]">
                Draft, approval, disbursement with double-entry journal posting, and bank advice export.
              </p>
            </div>
          </div>

          {runsLoading ? (
            <div className="py-12 flex justify-center">
              <Spinner label="Loading payroll runs…" />
            </div>
          ) : runsData && runsData.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)] font-semibold uppercase tracking-wider">
                    <th className="p-3">Period</th>
                    <th className="p-3">Working Days</th>
                    <th className="p-3 text-right">Gross Pay</th>
                    <th className="p-3 text-right">Statutory Deductions</th>
                    <th className="p-3 text-right">Net Payable</th>
                    <th className="p-3 text-center">Status</th>
                    <th className="p-3 text-right">Disbursement / Export</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {runsData.map((run) => (
                    <tr key={run.id} className="hover:bg-[var(--paper)]/50">
                      <td className="p-3 font-semibold text-[var(--ink)]">
                        {monthNames[run.month]} {run.year}
                      </td>
                      <td className="p-3 font-mono">{run.workingDays} days</td>
                      <td className="p-3 text-right font-mono font-medium">
                        {run.totalGrossFormatted ?? `₹${(run.totalGrossPaise / 100).toFixed(2)}`}
                      </td>
                      <td className="p-3 text-right font-mono text-[var(--oxblood)]">
                        {run.totalDeductionsFormatted ?? `₹${(run.totalDeductionsPaise / 100).toFixed(2)}`}
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-emerald-800">
                        {run.totalNetFormatted ?? `₹${(run.totalNetPaise / 100).toFixed(2)}`}
                      </td>
                      <td className="p-3 text-center">
                        <Badge
                          tone={
                            run.status === 'disbursed'
                              ? 'forest'
                              : run.status === 'approved'
                              ? 'brass'
                              : 'neutral'
                          }
                        >
                          {run.status.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {run.status === 'draft' && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-xs h-7 px-2"
                              loading={actionInProgress === run.id}
                              onClick={() => handleApproveRun(run.id)}
                            >
                              Approve Run
                            </Button>
                          )}
                          {run.status === 'approved' && (
                            <Button
                              variant="primary"
                              size="sm"
                              className="text-xs h-7 px-2"
                              loading={actionInProgress === run.id}
                              onClick={() => handleDisburseRun(run.id)}
                            >
                              Disburse Bank Transfer
                            </Button>
                          )}
                          {run.status === 'disbursed' && (
                            <a
                              href={`/api/payroll/runs/${run.id}/bank-advice`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-[var(--brass)] hover:underline font-medium"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Bank Advice CSV
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No Payroll Runs"
              description="Click 'Process Monthly Payroll Run' above to compute staff salaries."
            />
          )}
        </Card>
      )}

      {/* TAB 2: STAFF PAYSLIPS */}
      {activeTab === 'payslips' && (
        <Card className="border border-[var(--hairline)] overflow-hidden">
          <div className="p-4 border-b border-[var(--hairline)] flex items-center justify-between">
            <div>
              <h3 className="font-display font-semibold text-sm text-[var(--ink)]">
                Staff Individual Payslip Registry
              </h3>
              <p className="text-xs text-[var(--muted-ink)]">
                Comprehensive itemized payslips ready for pure-JS client/server PDF generation.
              </p>
            </div>
          </div>

          {payslipsLoading ? (
            <div className="py-12 flex justify-center">
              <Spinner label="Loading payslips…" />
            </div>
          ) : payslipsData && payslipsData.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)] font-semibold uppercase tracking-wider">
                    <th className="p-3">Payslip No</th>
                    <th className="p-3">Staff Member</th>
                    <th className="p-3">Employee Code</th>
                    <th className="p-3">Days Worked</th>
                    <th className="p-3 text-right">Gross Pay</th>
                    <th className="p-3 text-right">PF (12%)</th>
                    <th className="p-3 text-right">PT / TDS</th>
                    <th className="p-3 text-right">Net Payable</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {payslipsData.map((ps) => (
                    <tr key={ps.id} className="hover:bg-[var(--paper)]/50">
                      <td className="p-3 font-mono font-bold text-[var(--ink)]">{ps.payslipNumber}</td>
                      <td className="p-3 font-medium text-[var(--ink)]">{ps.staffName ?? 'Staff Member'}</td>
                      <td className="p-3 font-mono text-[var(--muted-ink)]">{ps.empCode ?? '—'}</td>
                      <td className="p-3 font-mono">{ps.daysWorked} days</td>
                      <td className="p-3 text-right font-mono font-medium">{ps.grossPayFormatted}</td>
                      <td className="p-3 text-right font-mono text-[var(--oxblood)]">
                        ₹{(ps.pfDeductionPaise / 100).toFixed(2)}
                      </td>
                      <td className="p-3 text-right font-mono text-[var(--oxblood)]">
                        ₹{((ps.ptDeductionPaise + ps.tdsDeductionPaise) / 100).toFixed(2)}
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-emerald-800">
                        {ps.netPayFormatted}
                      </td>
                      <td className="p-3 text-right">
                        <a
                          href={`/api/payroll/payslips/${ps.id}/pdf`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[var(--brass)] hover:underline font-medium"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          PDF Payslip
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No Payslips Generated" description="Process a monthly payroll run to generate payslips." />
          )}
        </Card>
      )}

      {/* TAB 3: SALARY STRUCTURE MASTER */}
      {activeTab === 'structures' && (
        <Card className="border border-[var(--hairline)] overflow-hidden">
          <div className="p-4 border-b border-[var(--hairline)] flex items-center justify-between">
            <div>
              <h3 className="font-display font-semibold text-sm text-[var(--ink)]">
                Configured Staff Salary Master
              </h3>
              <p className="text-xs text-[var(--muted-ink)]">
                Base compensation, allowances, and statutory applicability profiles.
              </p>
            </div>
          </div>

          {structuresLoading ? (
            <div className="py-12 flex justify-center">
              <Spinner label="Loading salary structures…" />
            </div>
          ) : structuresData && structuresData.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)] font-semibold uppercase tracking-wider">
                    <th className="p-3">Employee Code</th>
                    <th className="p-3">Staff Name</th>
                    <th className="p-3 text-right">Basic Pay</th>
                    <th className="p-3 text-right">DA</th>
                    <th className="p-3 text-right">HRA</th>
                    <th className="p-3 text-right">Allowances</th>
                    <th className="p-3 text-center">EPF / ESI / PT</th>
                    <th className="p-3 text-right">Monthly TDS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {structuresData.map((s) => (
                    <tr key={s.id} className="hover:bg-[var(--paper)]/50">
                      <td className="p-3 font-mono font-medium">{s.empCode ?? '—'}</td>
                      <td className="p-3 font-semibold text-[var(--ink)]">{s.staffName ?? 'Staff Member'}</td>
                      <td className="p-3 text-right font-mono">₹{(s.basicPaise / 100).toFixed(2)}</td>
                      <td className="p-3 text-right font-mono">₹{(s.daPaise / 100).toFixed(2)}</td>
                      <td className="p-3 text-right font-mono">₹{(s.hraPaise / 100).toFixed(2)}</td>
                      <td className="p-3 text-right font-mono">₹{(s.allowancesPaise / 100).toFixed(2)}</td>
                      <td className="p-3 text-center font-mono text-[11px]">
                        <span className={s.pfApplicable ? 'text-emerald-700 font-bold' : 'text-gray-400'}>PF</span>{' '}
                        • <span className={s.esiApplicable ? 'text-emerald-700 font-bold' : 'text-gray-400'}>ESI</span>{' '}
                        • <span className={s.ptApplicable ? 'text-emerald-700 font-bold' : 'text-gray-400'}>PT</span>
                      </td>
                      <td className="p-3 text-right font-mono">₹{(s.tdsMonthlyPaise / 100).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No Salary Structures" description="Configure salary components for staff members." />
          )}
        </Card>
      )}

      {/* GENERATE RUN MODAL */}
      <Modal
        open={generateRunModalOpen}
        onOpenChange={setGenerateRunModalOpen}
        title="Compute Monthly Payroll Run"
        description="Calculates pro-rata attendance pay and statutory deductions for all active staff."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setGenerateRunModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={actionInProgress === 'generate'}
              onClick={handleGenerateRun}
            >
              Generate Run
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <Field id="run-month" label="Payroll Month" required>
              <Select
                id="run-month"
                value={runMonth}
                onChange={(e) => setRunMonth(Number(e.target.value))}
              >
                {monthNames.map((name, idx) =>
                  idx > 0 ? (
                    <option key={idx} value={idx}>
                      {name}
                    </option>
                  ) : null
                )}
              </Select>
            </Field>

            <Field id="run-year" label="Year" required>
              <Input
                id="run-year"
                type="number"
                value={runYear}
                onChange={(e) => setRunYear(Number(e.target.value))}
              />
            </Field>
          </div>

          <Field id="run-days" label="Official Working Days in Month" required>
            <Input
              id="run-days"
              type="number"
              value={runWorkingDays}
              onChange={(e) => setRunWorkingDays(Number(e.target.value))}
            />
          </Field>
        </div>
      </Modal>

      {/* CONFIGURE SALARY STRUCTURE MODAL */}
      <Modal
        open={newStructureModalOpen}
        onOpenChange={setNewStructureModalOpen}
        title="Configure Staff Salary Structure"
        description="Set base remuneration components and statutory deduction applicability."
        wide
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setNewStructureModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleCreateStructure}>
              Save Salary Structure
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <Field id="struct-staff" label="Select Staff Member" required>
            <Select
              id="struct-staff"
              value={selectedStaffId}
              onChange={(e) => setSelectedStaffId(e.target.value)}
            >
              <option value="">Select Staff…</option>
              {staffList?.items?.map((stf) => (
                <option key={stf.id} value={stf.id}>
                  {stf.empCode} - {stf.name} ({stf.designation ?? 'Faculty'})
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field id="s-basic" label="Basic Pay (₹)" required>
              <Input
                id="s-basic"
                type="number"
                value={structBasicInr}
                onChange={(e) => setStructBasicInr(e.target.value)}
              />
            </Field>

            <Field id="s-da" label="Dearness Allowance (DA)" required>
              <Input
                id="s-da"
                type="number"
                value={structDaInr}
                onChange={(e) => setStructDaInr(e.target.value)}
              />
            </Field>

            <Field id="s-hra" label="House Rent Allowance" required>
              <Input
                id="s-hra"
                type="number"
                value={structHraInr}
                onChange={(e) => setStructHraInr(e.target.value)}
              />
            </Field>

            <Field id="s-allow" label="Special Allowances" required>
              <Input
                id="s-allow"
                type="number"
                value={structAllowancesInr}
                onChange={(e) => setStructAllowancesInr(e.target.value)}
              />
            </Field>
          </div>

          <div className="grid grid-cols-3 gap-3 border-t border-[var(--hairline)] pt-3">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="pf-box"
                checked={structPf}
                onChange={(e) => setStructPf(e.target.checked)}
                className="rounded border-[var(--hairline)]"
              />
              <label htmlFor="pf-box" className="text-xs text-[var(--ink)]">
                EPF 12% (Basic + DA)
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="esi-box"
                checked={structEsi}
                onChange={(e) => setStructEsi(e.target.checked)}
                className="rounded border-[var(--hairline)]"
              />
              <label htmlFor="esi-box" className="text-xs text-[var(--ink)]">
                ESI 0.75% (Gross ≤ ₹21k)
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="pt-box"
                checked={structPt}
                onChange={(e) => setStructPt(e.target.checked)}
                className="rounded border-[var(--hairline)]"
              />
              <label htmlFor="pt-box" className="text-xs text-[var(--ink)]">
                Professional Tax (₹200)
              </label>
            </div>
          </div>

          <Field id="s-tds" label="Monthly TDS Tax Deduction (₹)">
            <Input
              id="s-tds"
              type="number"
              value={structTdsInr}
              onChange={(e) => setStructTdsInr(e.target.value)}
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
