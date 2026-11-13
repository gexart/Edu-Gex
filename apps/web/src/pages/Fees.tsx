import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CreditCard,
  Search,
  FileText,
  CheckCircle2,
  AlertCircle,
  Download,
  Plus,
  Receipt,
  Layers,
  ArrowRight,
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

interface StudentLookupItem {
  id: string;
  name: string;
  admissionNo: string;
  rollNo?: string;
  className?: string;
  sectionName?: string;
  fatherName?: string;
}

interface FeeDemandItem {
  id: string;
  studentId: string;
  studentName?: string;
  admissionNo?: string;
  className?: string;
  sectionName?: string;
  installmentName?: string;
  dueDate: string;
  grossAmountPaise: number;
  concessionAmountPaise: number;
  fineAmountPaise: number;
  netAmountPaise: number;
  paidAmountPaise: number;
  balancePaise: number;
  grossFormatted: string;
  netFormatted: string;
  paidFormatted: string;
  balanceFormatted: string;
  status: 'pending' | 'partial' | 'paid' | 'overdue';
}

interface FeeHead {
  id: string;
  name: string;
  code: string;
  isRecurring: boolean;
  description?: string;
  status: string;
}

interface FeeStructure {
  id: string;
  name: string;
  category: string;
  classId: string;
  items?: {
    id: string;
    feeHeadId: string;
    amountPaise: number;
    amountFormatted?: string;
    periodicity: string;
  }[];
}

interface FeeReceipt {
  id: string;
  receiptNumber: string;
  paymentDate: string;
  amountPaise: number;
  amountFormatted: string;
  paymentMode: string;
  referenceNumber?: string;
  studentName?: string;
  admissionNumber?: string;
}

export function Fees() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<'pos' | 'dues' | 'master' | 'receipts'>('pos');

  // POS State
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<StudentLookupItem | null>(null);
  const [collectModalOpen, setCollectModalOpen] = useState(false);
  const [successReceipt, setSuccessReceipt] = useState<{ id: string; receiptNumber: string; amountFormatted: string } | null>(null);

  // Collect form state
  const [selectedDemandId, setSelectedDemandId] = useState<string>('');
  const [paymentMode, setPaymentMode] = useState<string>('cash');
  const [payAmountInr, setPayAmountInr] = useState<string>('');
  const [referenceNo, setReferenceNo] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Master Modals
  const [headModalOpen, setHeadModalOpen] = useState(false);
  const [newHeadName, setNewHeadName] = useState('');
  const [newHeadCode, setNewHeadCode] = useState('');
  const [newHeadRecurring, setNewHeadRecurring] = useState(true);

  // Dues filters
  const [dueStatusFilter, setDueStatusFilter] = useState('all');

  // Queries
  const { data: studentsData } = useQuery({
    queryKey: ['students', 'search', studentSearch],
    queryFn: () => api.get<{ items: StudentLookupItem[] }>(`/api/students?query=${encodeURIComponent(studentSearch)}&limit=10`),
    enabled: studentSearch.length >= 2,
  });

  const { data: duesData, isLoading: duesLoading } = useQuery({
    queryKey: ['fees', 'dues', dueStatusFilter],
    queryFn: () => api.get<{
      demands: FeeDemandItem[];
      totalDuePaise: number;
      totalDueFormatted: string;
      defaultersCount: number;
    }>(`/api/fees/dues${dueStatusFilter !== 'all' ? `?status=${dueStatusFilter}` : ''}`),
  });

  const { data: headsData, isLoading: headsLoading } = useQuery({
    queryKey: ['fees', 'heads'],
    queryFn: () => api.get<FeeHead[]>('/api/fees/heads'),
  });

  const { data: structuresData } = useQuery({
    queryKey: ['fees', 'structures'],
    queryFn: () => api.get<FeeStructure[]>('/api/fees/structures'),
  });

  const { data: receiptsData, isLoading: receiptsLoading } = useQuery({
    queryKey: ['fees', 'receipts'],
    queryFn: () => api.get<FeeReceipt[]>('/api/fees/receipts'),
  });

  // Selected student's outstanding demands
  const { data: studentDues, isLoading: studentDuesLoading, refetch: refetchStudentDues } = useQuery({
    queryKey: ['fees', 'student-dues', selectedStudent?.id],
    queryFn: () => api.get<{ demands: FeeDemandItem[]; totalDueFormatted: string }>(`/api/fees/students/${selectedStudent?.id}/dues`),
    enabled: Boolean(selectedStudent?.id),
  });

  const handleSelectStudent = (stu: StudentLookupItem) => {
    setSelectedStudent(stu);
    setStudentSearch('');
  };

  const handleOpenCollect = (demand?: FeeDemandItem) => {
    if (demand) {
      setSelectedDemandId(demand.id);
      setPayAmountInr((demand.balancePaise / 100).toFixed(2));
    } else if (studentDues?.demands && studentDues.demands.length > 0) {
      setSelectedDemandId(studentDues.demands[0]!.id);
      setPayAmountInr((studentDues.demands[0]!.balancePaise / 100).toFixed(2));
    }
    setCollectModalOpen(true);
  };

  const handleExecutePayment = async () => {
    if (!selectedStudent || !selectedDemandId || !payAmountInr) return;
    const amountPaise = Math.round(parseFloat(payAmountInr) * 100);
    if (isNaN(amountPaise) || amountPaise <= 0) return;

    setIsSubmitting(true);
    try {
      const res = await api.post<{
        paymentId: string;
        receiptNumber: string;
        amountFormatted: string;
      }>('/api/fees/collect', {
        studentId: selectedStudent.id,
        demandId: selectedDemandId,
        amountPaise,
        paymentMode,
        referenceNumber: referenceNo || undefined,
        notes: notes || undefined,
      });

      setCollectModalOpen(false);
      setSuccessReceipt({
        id: res.paymentId,
        receiptNumber: res.receiptNumber,
        amountFormatted: res.amountFormatted,
      });
      refetchStudentDues();
      qc.invalidateQueries({ queryKey: ['fees'] });
      qc.invalidateQueries({ queryKey: ['accounts'] });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Payment collection failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateHead = async () => {
    if (!newHeadName || !newHeadCode) return;
    try {
      await api.post('/api/fees/heads', {
        name: newHeadName,
        code: newHeadCode.toUpperCase(),
        isRecurring: newHeadRecurring,
      });
      setHeadModalOpen(false);
      setNewHeadName('');
      setNewHeadCode('');
      qc.invalidateQueries({ queryKey: ['fees', 'heads'] });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to create fee head');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fee Management & Collection Desk"
        description="POS fee counter, student fee ledger, installment schedules, concession waivers, and instant PDF receipt generation."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setActiveTab('master')}
            >
              <Layers className="w-3.5 h-3.5 mr-1" />
              Fee Master
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setActiveTab('pos');
              }}
            >
              <CreditCard className="w-3.5 h-3.5 mr-1" />
              Counter POS Desk
            </Button>
          </div>
        }
      />

      {/* Navigation Tabs */}
      <div className="border-b border-[var(--hairline)] flex gap-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('pos')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'pos'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          Counter POS Desk
        </button>
        <button
          onClick={() => setActiveTab('dues')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'dues'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <AlertCircle className="w-4 h-4" />
          Dues & Aging Ledger
          {duesData?.defaultersCount ? (
            <span className="ml-1 px-1.5 py-0.5 text-xs bg-[var(--oxblood)] text-white rounded-full font-mono">
              {duesData.defaultersCount}
            </span>
          ) : null}
        </button>
        <button
          onClick={() => setActiveTab('receipts')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'receipts'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Receipt className="w-4 h-4" />
          Receipts Journal
        </button>
        <button
          onClick={() => setActiveTab('master')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'master'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Layers className="w-4 h-4" />
          Structures & Heads Master
        </button>
      </div>

      {/* TAB 1: POS COUNTER */}
      {activeTab === 'pos' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Student Selector & Info */}
          <div className="lg:col-span-1 space-y-4">
            <Card className="p-5 border border-[var(--hairline)] bg-[var(--surface)]">
              <h3 className="font-display font-semibold text-base mb-3 text-[var(--ink)]">
                Student Lookup
              </h3>
              <p className="text-xs text-[var(--muted-ink)] mb-3">
                Search by student name, admission number (e.g. THA/2025/0001), or roll number.
              </p>

              <div className="relative mb-3">
                <Input
                  placeholder="Type admission no or student name…"
                  prefixNode={<Search className="w-4 h-4 text-[var(--muted-ink)]" />}
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                />

                {studentsData?.items && studentsData.items.length > 0 && (
                  <div className="absolute z-20 left-0 right-0 top-full mt-1 bg-[var(--surface)] border border-[var(--hairline)] rounded shadow-lg max-h-56 overflow-y-auto">
                    {studentsData.items.map((stu) => (
                      <button
                        key={stu.id}
                        type="button"
                        onClick={() => handleSelectStudent(stu)}
                        className="w-full text-left px-3 py-2 text-xs border-b border-[var(--hairline)] hover:bg-[var(--paper)] flex items-center justify-between"
                      >
                        <div>
                          <div className="font-semibold text-[var(--ink)]">{stu.name}</div>
                          <div className="text-[var(--muted-ink)] font-mono">
                            {stu.admissionNo} • {stu.className ?? 'Class 10-A'}
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[var(--muted-ink)]" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {selectedStudent ? (
                <div className="mt-4 pt-4 border-t border-[var(--hairline)] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[var(--muted-ink)]">Student Name</span>
                    <span className="text-sm font-semibold text-[var(--ink)]">{selectedStudent.name}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[var(--muted-ink)]">Admission No</span>
                    <span className="text-xs font-mono font-medium">{selectedStudent.admissionNo}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[var(--muted-ink)]">Class / Section</span>
                    <span className="text-xs">{selectedStudent.className ?? 'Class 10-A'}</span>
                  </div>
                  {selectedStudent.fatherName && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-[var(--muted-ink)]">Guardian</span>
                      <span className="text-xs">{selectedStudent.fatherName}</span>
                    </div>
                  )}
                  <div className="pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full text-xs"
                      onClick={() => setSelectedStudent(null)}
                    >
                      Clear Selection
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-6 border border-dashed border-[var(--hairline)] rounded text-xs text-[var(--muted-ink)]">
                  No student selected yet. Use the search bar above to begin collection.
                </div>
              )}
            </Card>

            {/* Quick Demo Pre-fills */}
            <Card className="p-4 border border-[var(--hairline)] bg-[var(--paper)]">
              <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-ink)] mb-2">
                Quick Test Profiles
              </div>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedStudent({ id: 'stu_0001', name: 'Aarav Sharma', admissionNo: 'THA/2024/0001', className: 'Class 10-A' })}
                  className="w-full text-left px-2.5 py-1.5 text-xs bg-[var(--surface)] hover:border-[var(--brass)] border border-[var(--hairline)] rounded flex justify-between items-center"
                >
                  <span className="font-medium text-[var(--ink)]">Aarav Sharma (Has Pending Dues)</span>
                  <span className="text-[10px] font-mono text-[var(--oxblood)]">₹17,000 due</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStudent({ id: 'stu_0002', name: 'Vivaan Saxena', admissionNo: 'THA/2024/0002', className: 'Class 10-A' })}
                  className="w-full text-left px-2.5 py-1.5 text-xs bg-[var(--surface)] hover:border-[var(--brass)] border border-[var(--hairline)] rounded flex justify-between items-center"
                >
                  <span className="font-medium text-[var(--ink)]">Vivaan Saxena (Term 1 Paid)</span>
                  <span className="text-[10px] font-mono text-emerald-700">All Clear</span>
                </button>
              </div>
            </Card>
          </div>

          {/* Right: Outstanding Demands & Ledger */}
          <div className="lg:col-span-2 space-y-4">
            <Card className="p-5 border border-[var(--hairline)] bg-[var(--surface)]">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-display font-semibold text-base text-[var(--ink)]">
                    Outstanding Fee Installments
                  </h3>
                  <p className="text-xs text-[var(--muted-ink)]">
                    Generated quarterly/annual demands with concessions, late fines and payments.
                  </p>
                </div>
                {selectedStudent && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleOpenCollect()}
                    disabled={!studentDues?.demands || studentDues.demands.every((d) => d.balancePaise <= 0)}
                  >
                    <CreditCard className="w-3.5 h-3.5 mr-1" />
                    Accept Payment
                  </Button>
                )}
              </div>

              {studentDuesLoading ? (
                <div className="py-12 flex justify-center">
                  <Spinner label="Loading student fee ledger…" />
                </div>
              ) : selectedStudent ? (
                studentDues?.demands && studentDues.demands.length > 0 ? (
                  <div className="space-y-3">
                    {studentDues.demands.map((dem) => (
                      <div
                        key={dem.id}
                        className={`p-4 rounded border transition-colors ${
                          dem.balancePaise > 0
                            ? 'border-[var(--hairline)] bg-[var(--surface)] hover:border-[var(--ink)]'
                            : 'border-emerald-200 bg-emerald-50/40'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-[var(--ink)]">
                              {dem.installmentName ?? 'Term Installment'}
                            </span>
                            <Badge
                              tone={
                                dem.status === 'paid'
                                  ? 'forest'
                                  : dem.status === 'partial'
                                  ? 'brass'
                                  : 'oxblood'
                              }
                            >
                              {dem.status.toUpperCase()}
                            </Badge>
                          </div>
                          <span className="text-xs font-mono text-[var(--muted-ink)]">
                            Due Date: {dem.dueDate}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-2 border-y border-[var(--hairline)] my-2 text-xs">
                          <div>
                            <span className="text-[var(--muted-ink)] block">Gross Demand</span>
                            <span className="font-mono font-medium">{dem.grossFormatted}</span>
                          </div>
                          <div>
                            <span className="text-[var(--muted-ink)] block">Concession / RTE</span>
                            <span className="font-mono text-emerald-700">
                              {dem.concessionAmountPaise > 0 ? `-₹${(dem.concessionAmountPaise / 100).toFixed(2)}` : '₹0.00'}
                            </span>
                          </div>
                          <div>
                            <span className="text-[var(--muted-ink)] block">Paid So Far</span>
                            <span className="font-mono text-emerald-800">{dem.paidFormatted}</span>
                          </div>
                          <div>
                            <span className="text-[var(--muted-ink)] block">Net Outstanding</span>
                            <span className="font-mono font-semibold text-[var(--oxblood)]">
                              {dem.balanceFormatted}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                          {dem.balancePaise > 0 ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              className="text-xs"
                              onClick={() => handleOpenCollect(dem)}
                            >
                              Collect Installment
                            </Button>
                          ) : (
                            <span className="text-xs text-emerald-700 flex items-center gap-1 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Fully Paid
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="No Demands Found"
                    description="No fee demands have been generated for this student in the current session."
                  />
                )
              ) : (
                <EmptyState
                  title="Select a Student"
                  description="Use the left panel to search for a student and inspect their active fee ledger."
                />
              )}
            </Card>

            {/* Success Receipt Banner */}
            {successReceipt && (
              <div className="p-4 bg-emerald-50 border border-emerald-300 rounded flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-emerald-200 text-emerald-900 flex items-center justify-center">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-semibold text-sm text-emerald-950">
                      Payment Recorded: {successReceipt.receiptNumber}
                    </div>
                    <div className="text-xs text-emerald-800 font-mono">
                      Amount Collected: {successReceipt.amountFormatted}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={`/api/fees/receipts/${successReceipt.id}/pdf`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center px-3 py-1.5 text-xs font-medium bg-emerald-700 text-white rounded hover:bg-emerald-800 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 mr-1" />
                    Download PDF Receipt
                  </a>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSuccessReceipt(null)}
                  >
                    Dismiss
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: DUES & AGING LEDGER */}
      {activeTab === 'dues' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="p-4 border border-[var(--hairline)]">
              <span className="text-xs uppercase tracking-wider text-[var(--muted-ink)] font-semibold">
                Total Unpaid Dues
              </span>
              <div className="text-2xl font-mono font-bold mt-1 text-[var(--oxblood)]">
                {duesData?.totalDueFormatted ?? '₹0.00'}
              </div>
              <span className="text-[11px] text-[var(--muted-ink)]">Outstanding student tuition balance</span>
            </Card>
            <Card className="p-4 border border-[var(--hairline)]">
              <span className="text-xs uppercase tracking-wider text-[var(--muted-ink)] font-semibold">
                Defaulters Count
              </span>
              <div className="text-2xl font-mono font-bold mt-1 text-[var(--ink)]">
                {duesData?.defaultersCount ?? 0}
              </div>
              <span className="text-[11px] text-[var(--muted-ink)]">Students with overdue installments</span>
            </Card>
            <Card className="p-4 border border-[var(--hairline)]">
              <span className="text-xs uppercase tracking-wider text-[var(--muted-ink)] font-semibold">
                Filter Status
              </span>
              <div className="mt-2">
                <Select
                  value={dueStatusFilter}
                  onChange={(e) => setDueStatusFilter(e.target.value)}
                >
                  <option value="all">All Demands (Pending & Paid)</option>
                  <option value="pending">Pending Only</option>
                  <option value="partial">Partially Paid</option>
                  <option value="paid">Fully Settled</option>
                </Select>
              </div>
            </Card>
          </div>

          <Card className="border border-[var(--hairline)] overflow-hidden">
            {duesLoading ? (
              <div className="py-12 flex justify-center">
                <Spinner label="Loading fee register…" />
              </div>
            ) : duesData?.demands && duesData.demands.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)] font-semibold uppercase tracking-wider">
                      <th className="p-3">Admission No</th>
                      <th className="p-3">Student Name</th>
                      <th className="p-3">Class</th>
                      <th className="p-3">Installment</th>
                      <th className="p-3">Due Date</th>
                      <th className="p-3 text-right">Net Due</th>
                      <th className="p-3 text-right">Paid</th>
                      <th className="p-3 text-right">Balance</th>
                      <th className="p-3 text-center">Status</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--hairline)]">
                    {duesData.demands.map((row) => (
                      <tr key={row.id} className="hover:bg-[var(--paper)]/50">
                        <td className="p-3 font-mono font-medium">{row.admissionNo}</td>
                        <td className="p-3 font-semibold text-[var(--ink)]">{row.studentName}</td>
                        <td className="p-3">{row.className ?? 'Class 10-A'}</td>
                        <td className="p-3">{row.installmentName ?? 'Term 1'}</td>
                        <td className="p-3 font-mono">{row.dueDate}</td>
                        <td className="p-3 text-right font-mono">{row.netFormatted}</td>
                        <td className="p-3 text-right font-mono text-emerald-800">{row.paidFormatted}</td>
                        <td className="p-3 text-right font-mono font-bold text-[var(--oxblood)]">
                          {row.balanceFormatted}
                        </td>
                        <td className="p-3 text-center">
                          <Badge
                            tone={
                              row.status === 'paid'
                                ? 'forest'
                                : row.status === 'partial'
                                ? 'brass'
                                : 'oxblood'
                            }
                          >
                            {row.status.toUpperCase()}
                          </Badge>
                        </td>
                        <td className="p-3 text-right">
                          {row.balancePaise > 0 ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-xs h-7 px-2"
                              onClick={() => {
                                setSelectedStudent({
                                  id: row.studentId,
                                  name: row.studentName ?? '',
                                  admissionNo: row.admissionNo ?? '',
                                });
                                setSelectedDemandId(row.id);
                                setPayAmountInr((row.balancePaise / 100).toFixed(2));
                                setActiveTab('pos');
                                setCollectModalOpen(true);
                              }}
                            >
                              Collect
                            </Button>
                          ) : (
                            <span className="text-emerald-700 font-mono text-[11px]">Paid</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="No Demands Found"
                description="No student fee demands matching the active filter criteria."
              />
            )}
          </Card>
        </div>
      )}

      {/* TAB 3: RECEIPTS JOURNAL */}
      {activeTab === 'receipts' && (
        <Card className="border border-[var(--hairline)] overflow-hidden">
          <div className="p-4 border-b border-[var(--hairline)] flex items-center justify-between">
            <div>
              <h3 className="font-display font-semibold text-sm text-[var(--ink)]">
                Sequential Receipt Audit Log
              </h3>
              <p className="text-xs text-[var(--muted-ink)]">
                Official counter and online payment receipts with immutable sequential numbers.
              </p>
            </div>
          </div>

          {receiptsLoading ? (
            <div className="py-12 flex justify-center">
              <Spinner label="Loading receipt journal…" />
            </div>
          ) : receiptsData && receiptsData.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)] font-semibold uppercase tracking-wider">
                    <th className="p-3">Receipt No</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Student Name</th>
                    <th className="p-3">Admission No</th>
                    <th className="p-3">Payment Mode</th>
                    <th className="p-3">Reference / UTR</th>
                    <th className="p-3 text-right">Amount</th>
                    <th className="p-3 text-right">Receipt PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {receiptsData.map((rec) => (
                    <tr key={rec.id} className="hover:bg-[var(--paper)]/50">
                      <td className="p-3 font-mono font-bold text-[var(--ink)]">{rec.receiptNumber}</td>
                      <td className="p-3 font-mono">{rec.paymentDate}</td>
                      <td className="p-3 font-medium">{rec.studentName ?? 'Student'}</td>
                      <td className="p-3 font-mono">{rec.admissionNumber ?? '—'}</td>
                      <td className="p-3 uppercase font-medium">{rec.paymentMode.replace('_', ' ')}</td>
                      <td className="p-3 font-mono text-[var(--muted-ink)]">{rec.referenceNumber ?? '—'}</td>
                      <td className="p-3 text-right font-mono font-bold">{rec.amountFormatted}</td>
                      <td className="p-3 text-right">
                        <a
                          href={`/api/fees/receipts/${rec.id}/pdf`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[var(--brass)] hover:underline font-medium"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          PDF
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No Receipts Issued"
              description="No fee collection receipts have been issued yet."
            />
          )}
        </Card>
      )}

      {/* TAB 4: STRUCTURES & HEADS MASTER */}
      {activeTab === 'master' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Fee Heads */}
            <Card className="p-5 border border-[var(--hairline)] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display font-semibold text-base text-[var(--ink)]">
                    Fee Heads Master
                  </h3>
                  <p className="text-xs text-[var(--muted-ink)]">
                    Chart of accounts linked billing components.
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => setHeadModalOpen(true)}>
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Add Head
                </Button>
              </div>

              {headsLoading ? (
                <Spinner label="Loading fee heads…" />
              ) : headsData && headsData.length > 0 ? (
                <div className="space-y-2">
                  {headsData.map((head) => (
                    <div
                      key={head.id}
                      className="p-3 border border-[var(--hairline)] rounded flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="font-semibold text-[var(--ink)]">{head.name}</div>
                        <div className="font-mono text-[var(--muted-ink)]">
                          Code: {head.code} • {head.isRecurring ? 'Recurring (Quarterly)' : 'One-time'}
                        </div>
                      </div>
                      <Badge tone="forest">Active</Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-[var(--muted-ink)]">No fee heads defined.</div>
              )}
            </Card>

            {/* Fee Structures */}
            <Card className="p-5 border border-[var(--hairline)] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display font-semibold text-base text-[var(--ink)]">
                    Standard Class Fee Structures
                  </h3>
                  <p className="text-xs text-[var(--muted-ink)]">
                    Annual schedules categorized by grade and scholarship quotas.
                  </p>
                </div>
              </div>

              {structuresData && structuresData.length > 0 ? (
                <div className="space-y-3">
                  {structuresData.map((struct) => (
                    <div
                      key={struct.id}
                      className="p-3 border border-[var(--hairline)] rounded space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--ink)]">{struct.name}</span>
                        <Badge tone="outline">{struct.category.toUpperCase()}</Badge>
                      </div>
                      {struct.items && struct.items.length > 0 && (
                        <div className="bg-[var(--paper)] p-2 rounded space-y-1">
                          {struct.items.map((item) => (
                            <div key={item.id} className="flex justify-between font-mono text-[11px]">
                              <span>Head: {item.feeHeadId}</span>
                              <span className="font-semibold">
                                {item.amountFormatted ?? `₹${(item.amountPaise / 100).toFixed(2)}`} / {item.periodicity}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-[var(--muted-ink)]">No fee structures configured.</div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* COLLECT PAYMENT MODAL */}
      <Modal
        open={collectModalOpen}
        onOpenChange={setCollectModalOpen}
        title="Record Fee Collection"
        description={`Collecting payment for ${selectedStudent?.name} (${selectedStudent?.admissionNo})`}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCollectModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={isSubmitting}
              onClick={handleExecutePayment}
            >
              Confirm & Issue Receipt
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <Field id="payment-mode" label="Payment Mode" required>
            <Select
              id="payment-mode"
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
            >
              <option value="cash">Cash (Counter Cash Desk)</option>
              <option value="upi">UPI (GPay / PhonePe / QR)</option>
              <option value="net_banking">Net Banking / NEFT / RTGS</option>
              <option value="pos_card">Credit / Debit Card (Swipe)</option>
              <option value="cheque">Bank Cheque / DD</option>
            </Select>
          </Field>

          <Field id="pay-amount" label="Amount to Collect (₹)" required>
            <Input
              id="pay-amount"
              type="number"
              step="0.01"
              value={payAmountInr}
              onChange={(e) => setPayAmountInr(e.target.value)}
              placeholder="e.g. 17000.00"
            />
          </Field>

          <Field id="ref-number" label="Transaction / Cheque / UTR Reference">
            <Input
              id="ref-number"
              placeholder="e.g. UPI-9281729182 or CHQ-001294"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
            />
          </Field>

          <Field id="payment-notes" label="Remarks / Ledger Narration">
            <Input
              id="payment-notes"
              placeholder="Optional notes for audit trail"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
        </div>
      </Modal>

      {/* ADD FEE HEAD MODAL */}
      <Modal
        open={headModalOpen}
        onOpenChange={setHeadModalOpen}
        title="Create Fee Head"
        description="Add a new billing component to chart of accounts"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setHeadModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleCreateHead}>
              Create Head
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <Field id="head-name" label="Fee Head Name" required>
            <Input
              id="head-name"
              placeholder="e.g. Science Lab & Robotics Fee"
              value={newHeadName}
              onChange={(e) => setNewHeadName(e.target.value)}
            />
          </Field>

          <Field id="head-code" label="Short Code" required>
            <Input
              id="head-code"
              placeholder="e.g. ROBOFEE"
              value={newHeadCode}
              onChange={(e) => setNewHeadCode(e.target.value)}
            />
          </Field>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="is-rec"
              checked={newHeadRecurring}
              onChange={(e) => setNewHeadRecurring(e.target.checked)}
              className="rounded border-[var(--hairline)]"
            />
            <label htmlFor="is-rec" className="text-xs text-[var(--ink)]">
              Recurring fee (billed every quarter/term)
            </label>
          </div>
        </div>
      </Modal>
    </div>
  );
}
