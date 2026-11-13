import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  Printer,
  CheckCircle2,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Input,
  Select,
  Modal,
  Field,
  Spinner,
} from '@edugex/ui';
import { api } from '../lib/api';

interface AcademicYearItem {
  id: string;
  name: string;
  code: string;
}
interface AcademicClassItem {
  id: string;
  name: string;
}
interface AcademicSectionItem {
  id: string;
  name: string;
}
interface PromotionStudentItem {
  id: string;
  admissionNo: string;
  firstName: string;
  lastName: string;
  className: string;
  sectionName: string;
  rollNo?: string | null;
}
interface PromotionSuccessSummary {
  promotedCount: number;
  detainedCount: number;
  leftCount: number;
}

export function Promotions() {
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState<'promotion' | 'transfer' | 'tc'>('promotion');

  // Academic years & classes
  const { data: years } = useQuery({
    queryKey: ['school', 'academic-years'],
    queryFn: () => api.get<AcademicYearItem[]>('/api/school/academic-years'),
  });

  const { data: classesList } = useQuery({
    queryKey: ['academics', 'classes'],
    queryFn: () => api.get<AcademicClassItem[]>('/api/academics/classes'),
  });

  // Source selections for promotion
  const [sourceClass, setSourceClass] = useState('cls_09');
  const [sourceSection, setSourceSection] = useState('');
  const [targetYear, setTargetYear] = useState('ay_2026_2027');
  const [targetClass, setTargetClass] = useState('cls_10');

  // Fetch sections for source class
  const { data: sourceSections } = useQuery({
    queryKey: ['academics', 'sections', sourceClass],
    queryFn: () => api.get<AcademicSectionItem[]>(`/api/academics/sections?classId=${sourceClass}`),
    enabled: Boolean(sourceClass),
  });

  // Fetch students in source class
  const { data: studentData, isLoading: studentsLoading } = useQuery({
    queryKey: ['students', 'for-promotion', sourceClass, sourceSection],
    queryFn: () => {
      const q = new URLSearchParams();
      q.set('classId', sourceClass);
      if (sourceSection) q.set('sectionId', sourceSection);
      q.set('limit', '50');
      return api.get<{ items: PromotionStudentItem[] }>(`/api/students?${q.toString()}`);
    },
    enabled: Boolean(sourceClass),
  });

  const students: PromotionStudentItem[] = studentData?.items ?? [];

  // Promotion actions state: map of studentId -> 'promote' | 'detain' | 'left_school'
  const [studentActions, setStudentActions] = useState<Record<string, 'promote' | 'detain' | 'left_school'>>({});
  const [promoting, setPromoting] = useState(false);
  const [promotionSuccess, setPromotionSuccess] = useState<PromotionSuccessSummary | null>(null);

  const getAction = (id: string) => studentActions[id] ?? 'promote';

  const setAction = (id: string, act: 'promote' | 'detain' | 'left_school') => {
    setStudentActions((prev) => ({ ...prev, [id]: act }));
  };

  const handleBulkPromote = async () => {
    setPromoting(true);
    setPromotionSuccess(null);
    try {
      const payload = {
        sourceAcademicYearId: 'ay_2025_2026',
        sourceClassId: sourceClass,
        targetAcademicYearId: targetYear || 'ay_2026_2027',
        targetClassId: targetClass,
        defaultTargetSectionId: 'sec_cls_10_a',
        promotions: students.map((s: PromotionStudentItem) => ({
          studentId: s.id,
          action: getAction(s.id),
        })),
      };

      const res = await api.post<{ summary: PromotionSuccessSummary }>('/api/promotions/bulk-promote', payload);
      setPromotionSuccess(res.summary);
      await qc.invalidateQueries({ queryKey: ['students'] });
    } catch (err) {
      console.error(err);
    } finally {
      setPromoting(false);
    }
  };

  // Certificate Issuance Modal State
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [certType, setCertType] = useState<'tc' | 'bonafide'>('tc');
  const [certStudentId, setCertStudentId] = useState('');
  const [certNumber, setCertNumber] = useState(`TC-2025-${Math.floor(100 + Math.random() * 900)}`);
  const [certIssueDate, setCertIssueDate] = useState('2025-05-15');
  const [certReason, setCertReason] = useState('Parent Relocation / Job Transfer');
  const [certPurpose, setCertPurpose] = useState('Passport Verification & Higher Studies');
  const [certLoading, setCertLoading] = useState(false);
  const [issuedCertId, setIssuedCertId] = useState<string | null>(null);

  const handleIssueCert = async (e: React.FormEvent) => {
    e.preventDefault();
    setCertLoading(true);
    try {
      if (certType === 'tc') {
        const res = await api.post<{ id: string }>('/api/promotions/certificates/tc', {
          studentId: certStudentId,
          tcNumber: certNumber,
          issueDate: certIssueDate,
          leavingDate: certIssueDate,
          reasonForLeaving: certReason,
          conduct: 'Exemplary',
          academicProgress: 'Passed & Promoted',
          duesCleared: true,
        });
        setIssuedCertId(res.id);
      } else {
        const res = await api.post<{ id: string }>('/api/promotions/certificates/bonafide', {
          studentId: certStudentId,
          certificateNumber: certNumber,
          issueDate: certIssueDate,
          purpose: certPurpose,
        });
        setIssuedCertId(res.id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setCertLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Promotions & Certification Ledger"
        description="End-of-term batch academic promotions, class transfer allocations, Transfer Certificates (TC), and Bonafide certificates."
        actions={
          <Button variant="brass" size="sm" onClick={() => {
            setIssuedCertId(null);
            setCertModalOpen(true);
          }}>
            <Award className="w-3.5 h-3.5 mr-1" />
            Issue Certificate
          </Button>
        }
      />

      <div className="border-b border-[var(--hairline)] flex gap-4 text-xs font-mono uppercase tracking-wider">
        <button
          type="button"
          onClick={() => setActiveTab('promotion')}
          className={`pb-2.5 font-medium transition-colors border-b-2 ${
            activeTab === 'promotion'
              ? 'border-[var(--brass)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          End-of-Year Batch Promotion
        </button>
      </div>

      {activeTab === 'promotion' && (
        <div className="space-y-6">
          {/* Promotion Source & Target Configuration */}
          <div className="p-4 border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] grid grid-cols-1 sm:grid-cols-4 gap-4">
            <Field id="src-class" label="Source Class">
              <Select id="src-class" value={sourceClass} onChange={(e) => setSourceClass(e.target.value)}>
                {classesList?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>

            <Field id="src-sec" label="Source Section">
              <Select id="src-sec" value={sourceSection} onChange={(e) => setSourceSection(e.target.value)}>
                <option value="">All Sections</option>
                {sourceSections?.map((s) => (
                  <option key={s.id} value={s.id}>
                    Section {s.name}
                  </option>
                ))}
              </Select>
            </Field>

            <Field id="tgt-year" label="Target Academic Year">
              <Select id="tgt-year" value={targetYear} onChange={(e) => setTargetYear(e.target.value)}>
                {years?.map((y) => (
                  <option key={y.id} value={y.id}>
                    Session {y.name}
                  </option>
                ))}
              </Select>
            </Field>

            <Field id="tgt-class" label="Target Next Class">
              <Select id="tgt-class" value={targetClass} onChange={(e) => setTargetClass(e.target.value)}>
                {classesList?.map((c) => (
                  <option key={c.id} value={c.id}>
                    Promote to {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          {promotionSuccess && (
            <div className="p-4 bg-[var(--forest-soft)] border border-[var(--forest)]/40 rounded-[var(--radius-sm)] text-xs text-[var(--forest)] font-medium flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-[var(--forest)]" />
                <span>
                  Promotion Complete: <strong>{promotionSuccess.promotedCount}</strong> students promoted to next class,{' '}
                  <strong>{promotionSuccess.detainedCount}</strong> detained, <strong>{promotionSuccess.leftCount}</strong> marked left school.
                </span>
              </div>
            </div>
          )}

          {/* Student Roster with Action Selector */}
          <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] overflow-hidden">
            <div className="p-4 border-b border-[var(--hairline)] flex items-center justify-between">
              <div>
                <h3 className="font-serif font-medium text-base">Candidate Roster for Academic Promotion</h3>
                <p className="text-xs text-[var(--muted-ink)]">
                  Verify pass/detain status for each enrolled pupil before executing batch promotion.
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                loading={promoting}
                disabled={students.length === 0}
                onClick={handleBulkPromote}
              >
                Execute Batch Promotion ({students.length} Pupils)
              </Button>
            </div>

            {studentsLoading ? (
              <div className="p-16 flex justify-center">
                <Spinner label="Loading student promotion roster…" />
              </div>
            ) : students.length === 0 ? (
              <div className="p-12 text-center text-xs text-[var(--muted-ink)]">
                No students found in selected source class.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--hairline)] bg-[var(--paper)]/50 font-mono text-[11px] text-[var(--muted-ink)] uppercase">
                      <th className="p-3">Admission No</th>
                      <th className="p-3">Student Name</th>
                      <th className="p-3">Current Class</th>
                      <th className="p-3">Roll No</th>
                      <th className="p-3 text-right">Promotion Decision</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--hairline)]">
                    {students.map((s: PromotionStudentItem) => {
                      const act = getAction(s.id);
                      return (
                        <tr key={s.id} className="hover:bg-[var(--paper)]/40 transition-colors">
                          <td className="p-3 font-mono font-medium text-[var(--ink)]">{s.admissionNo}</td>
                          <td className="p-3 font-medium text-[var(--ink)]">
                            {s.firstName} {s.lastName}
                          </td>
                          <td className="p-3 font-mono">
                            {s.className} - {s.sectionName}
                          </td>
                          <td className="p-3 font-mono">{s.rollNo ?? '-'}</td>
                          <td className="p-3 text-right">
                            <div className="inline-flex rounded-[var(--radius-sm)] border border-[var(--hairline)] overflow-hidden text-xs">
                              <button
                                type="button"
                                onClick={() => setAction(s.id, 'promote')}
                                className={`px-2.5 py-1 font-mono transition-colors ${
                                  act === 'promote' ? 'bg-[var(--forest)] text-white' : 'bg-[var(--paper)] text-[var(--muted-ink)] hover:text-[var(--ink)]'
                                }`}
                              >
                                Promote
                              </button>
                              <button
                                type="button"
                                onClick={() => setAction(s.id, 'detain')}
                                className={`px-2.5 py-1 font-mono transition-colors border-l border-r border-[var(--hairline)] ${
                                  act === 'detain' ? 'bg-[var(--oxblood)] text-white' : 'bg-[var(--paper)] text-[var(--muted-ink)] hover:text-[var(--ink)]'
                                }`}
                              >
                                Detain
                              </button>
                              <button
                                type="button"
                                onClick={() => setAction(s.id, 'left_school')}
                                className={`px-2.5 py-1 font-mono transition-colors ${
                                  act === 'left_school' ? 'bg-[var(--ink)] text-white' : 'bg-[var(--paper)] text-[var(--muted-ink)] hover:text-[var(--ink)]'
                                }`}
                              >
                                TC Issued
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Certificate Generator Modal */}
      <Modal open={certModalOpen} onOpenChange={setCertModalOpen} title="Generate Institutional Certificate on Letterhead">
        {issuedCertId ? (
          <div className="space-y-4 py-4 text-center">
            <div className="w-12 h-12 rounded-full bg-[var(--forest-soft)] text-[var(--forest)] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-lg font-medium text-[var(--ink)]">Certificate Generated Successfully</h3>
            <p className="text-xs text-[var(--muted-ink)]">
              Certificate Number: <strong>{certNumber}</strong> is logged in the permanent school registry.
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <a href={`/api/promotions/certificates/${issuedCertId}/render`} target="_blank" rel="noreferrer">
                <Button variant="primary">
                  <Printer className="w-4 h-4 mr-1.5" />
                  Print on Official Letterhead
                </Button>
              </a>
              <Button variant="outline" onClick={() => setCertModalOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleIssueCert} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field id="cert-type" label="Certificate Format" required>
                <Select id="cert-type" value={certType} onChange={(e) => setCertType(e.target.value as 'tc' | 'bonafide')}>
                  <option value="tc">Transfer Certificate (TC)</option>
                  <option value="bonafide">Bonafide Certificate</option>
                </Select>
              </Field>

              <Field id="cert-num" label="Certificate Serial Number" required>
                <Input id="cert-num" value={certNumber} onChange={(e) => setCertNumber(e.target.value)} required />
              </Field>
            </div>

            <Field id="cert-stu" label="Select Student" required>
              <Select id="cert-stu" value={certStudentId} onChange={(e) => setCertStudentId(e.target.value)} required>
                <option value="">-- Choose Pupil --</option>
                {students.map((s: PromotionStudentItem) => (
                  <option key={s.id} value={s.id}>
                    {s.firstName} {s.lastName} (Adm: {s.admissionNo} • {s.className})
                  </option>
                ))}
              </Select>
            </Field>

            <Field id="cert-date" label="Date of Issuance" required>
              <Input id="cert-date" type="date" value={certIssueDate} onChange={(e) => setCertIssueDate(e.target.value)} required />
            </Field>

            {certType === 'tc' ? (
              <Field id="cert-reason" label="Reason for Leaving School" required>
                <Input id="cert-reason" value={certReason} onChange={(e) => setCertReason(e.target.value)} required />
              </Field>
            ) : (
              <Field id="cert-purpose" label="Purpose of Certificate" required>
                <Input id="cert-purpose" value={certPurpose} onChange={(e) => setCertPurpose(e.target.value)} required />
              </Field>
            )}

            <div className="flex justify-end gap-2 pt-4 border-t border-[var(--hairline)]">
              <Button variant="outline" type="button" onClick={() => setCertModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="brass" type="submit" loading={certLoading} disabled={!certStudentId}>
                Issue & Prepare Print Layout
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

