import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  CheckCircle2,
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
} from '@edugex/ui';
import { api } from '../lib/api';

interface EnquiryItem {
  id: string;
  studentName: string;
  parentName: string;
  phone: string;
  seekingClassName?: string;
  source: string;
  status: string;
}

interface ApplicationItem {
  id: string;
  applicantFirstName: string;
  applicantLastName: string;
  dob: string;
  seekingClassId?: string;
  seekingClassName?: string;
  fatherName: string;
  fatherPhone: string;
  applicationNumber: string;
  status: string;
  checklistBirthCert?: boolean;
  checklistMarksheet?: boolean;
  checklistAadhaar?: boolean;
}

interface ClassItem {
  id: string;
  name: string;
}

interface SectionItem {
  id: string;
  name: string;
}

export function Admissions() {
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState<'pipeline' | 'applications'>('pipeline');
  const [statusFilter, setStatusFilter] = useState('all');

  // Enquiries
  const { data: enquiriesData, isLoading: enquiriesLoading } = useQuery({
    queryKey: ['admissions', 'enquiries', statusFilter],
    queryFn: () => api.get<{ items: EnquiryItem[] }>(`/api/admissions/enquiries${statusFilter !== 'all' ? `?status=${statusFilter}` : ''}`),
  });

  // Applications
  const { data: applicationsData, isLoading: applicationsLoading } = useQuery({
    queryKey: ['admissions', 'applications'],
    queryFn: () => api.get<{ items: ApplicationItem[] }>('/api/admissions/applications'),
  });

  // Classes for seeking dropdown
  const { data: classesList } = useQuery({
    queryKey: ['academics', 'classes'],
    queryFn: () => api.get<ClassItem[]>('/api/academics/classes'),
  });

  // Modals
  const [newEnquiryOpen, setNewEnquiryOpen] = useState(false);
  const [convertModalOpen, setConvertModalOpen] = useState(false);
  const [selectedApp, setSelectedApp] = useState<ApplicationItem | null>(null);

  const enquiries = enquiriesData?.items ?? [];
  const applications = applicationsData?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admissions & Enrollment Pipeline"
        description="Track prospective student enquiries, document checklist verifications, assessment interviews, and admission conversions."
        actions={
          <Button variant="primary" size="sm" onClick={() => setNewEnquiryOpen(true)}>
            <Plus className="w-3.5 h-3.5 mr-1" />
            Record Enquiry
          </Button>
        }
      />

      {/* Tabs */}
      <div className="border-b border-[var(--hairline)] flex gap-4 text-xs font-mono uppercase tracking-wider">
        <button
          type="button"
          onClick={() => setActiveTab('pipeline')}
          className={`pb-2.5 font-medium transition-colors border-b-2 ${
            activeTab === 'pipeline'
              ? 'border-[var(--brass)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          Enquiry Pipeline ({enquiries.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('applications')}
          className={`pb-2.5 font-medium transition-colors border-b-2 ${
            activeTab === 'applications'
              ? 'border-[var(--brass)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          Applications & Document Review ({applications.length})
        </button>
      </div>

      {/* Tab 1: Enquiry Pipeline */}
      {activeTab === 'pipeline' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between p-3 border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)]">
            <span className="text-xs font-mono uppercase text-[var(--muted-ink)]">Filter by Pipeline Stage:</span>
            <div className="flex flex-wrap gap-1.5 text-xs">
              {['all', 'new', 'contacted', 'visit_scheduled', 'applied', 'admitted'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-[var(--radius-sm)] font-mono uppercase text-[11px] border transition-colors ${
                    statusFilter === st
                      ? 'bg-[var(--ink)] text-white border-[var(--ink)]'
                      : 'bg-[var(--paper)] text-[var(--muted-ink)] border-[var(--hairline)] hover:text-[var(--ink)]'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] overflow-hidden">
            {enquiriesLoading ? (
              <div className="p-16 flex justify-center">
                <Spinner label="Loading admissions enquiries…" />
              </div>
            ) : enquiries.length === 0 ? (
              <EmptyState
                title="No enquiries in this stage"
                description="New enquiries from prospective parents will appear here."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--hairline)] bg-[var(--paper)]/50 font-mono text-[11px] text-[var(--muted-ink)] uppercase">
                      <th className="p-3">Candidate Pupil</th>
                      <th className="p-3">Parent Name</th>
                      <th className="p-3">Contact Mobile</th>
                      <th className="p-3">Seeking Class</th>
                      <th className="p-3">Source</th>
                      <th className="p-3">Pipeline Status</th>
                      <th className="p-3 text-right">Update Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--hairline)]">
                    {enquiries.map((enq: EnquiryItem) => (
                      <tr key={enq.id} className="hover:bg-[var(--paper)]/40 transition-colors">
                        <td className="p-3 font-medium text-[var(--ink)]">{enq.studentName}</td>
                        <td className="p-3 text-[var(--muted-ink)]">{enq.parentName}</td>
                        <td className="p-3 font-mono tabular-nums">{enq.phone}</td>
                        <td className="p-3 font-mono">{enq.seekingClassName ?? 'Class 1'}</td>
                        <td className="p-3 capitalize text-[var(--muted-ink)]">{enq.source.replace('_', ' ')}</td>
                        <td className="p-3">
                          <Badge
                            tone={
                              enq.status === 'admitted'
                                ? 'forest'
                                : enq.status === 'applied'
                                  ? 'brass'
                                  : enq.status === 'rejected'
                                    ? 'oxblood'
                                    : 'neutral'
                            }
                          >
                            {enq.status.replace('_', ' ')}
                          </Badge>
                        </td>
                        <td className="p-3 text-right">
                          <Select
                            className="h-7 text-xs w-36"
                            value={enq.status}
                            onChange={async (e) => {
                              await api.put(`/api/admissions/enquiries/${enq.id}/status`, {
                                status: e.target.value,
                              });
                              qc.invalidateQueries({ queryKey: ['admissions', 'enquiries'] });
                            }}
                          >
                            <option value="new">New</option>
                            <option value="contacted">Contacted</option>
                            <option value="visit_scheduled">Visit Scheduled</option>
                            <option value="applied">Applied</option>
                            <option value="admitted">Admitted</option>
                            <option value="rejected">Rejected</option>
                          </Select>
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

      {/* Tab 2: Applications & Document Review */}
      {activeTab === 'applications' && (
        <div className="space-y-4">
          <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] overflow-hidden">
            {applicationsLoading ? (
              <div className="p-16 flex justify-center">
                <Spinner label="Loading application documents and assessments…" />
              </div>
            ) : applications.length === 0 ? (
              <EmptyState title="No applications submitted yet" description="Applications submitted by parents or office staff will show up here." />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--hairline)] bg-[var(--paper)]/50 font-mono text-[11px] text-[var(--muted-ink)] uppercase">
                      <th className="p-3">Candidate</th>
                      <th className="p-3">Seeking Grade</th>
                      <th className="p-3">Father & Contact</th>
                      <th className="p-3">Document Checklist</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">One-Click Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--hairline)]">
                    {applications.map((app: ApplicationItem) => (
                      <tr key={app.id} className="hover:bg-[var(--paper)]/40 transition-colors">
                        <td className="p-3 font-medium text-[var(--ink)]">
                          {app.applicantFirstName} {app.applicantLastName}
                          <span className="block font-mono text-[11px] text-[var(--muted-ink)]">DOB: {app.dob}</span>
                        </td>
                        <td className="p-3 font-mono">{app.seekingClassName ?? 'Class 1'}</td>
                        <td className="p-3">
                          <span className="font-medium block">{app.fatherName}</span>
                          <span className="font-mono text-[11px] text-[var(--muted-ink)]">{app.fatherPhone}</span>
                        </td>
                        <td className="p-3">
                          <div className="flex gap-1.5 flex-wrap">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${app.checklistBirthCert ? 'bg-[var(--forest-soft)] text-[var(--forest)]' : 'bg-gray-100 text-gray-400'}`}>
                              Birth Cert
                            </span>
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${app.checklistMarksheet ? 'bg-[var(--forest-soft)] text-[var(--forest)]' : 'bg-gray-100 text-gray-400'}`}>
                              Marksheet
                            </span>
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${app.checklistAadhaar ? 'bg-[var(--forest-soft)] text-[var(--forest)]' : 'bg-gray-100 text-gray-400'}`}>
                              Aadhaar
                            </span>
                          </div>
                        </td>
                        <td className="p-3">
                          <Badge tone={app.status === 'converted' ? 'forest' : app.status === 'approved' ? 'brass' : 'neutral'}>
                            {app.status}
                          </Badge>
                        </td>
                        <td className="p-3 text-right">
                          {app.status === 'converted' ? (
                            <span className="text-[11px] font-mono text-[var(--forest)] flex items-center justify-end gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Enrolled
                            </span>
                          ) : (
                            <Button
                              variant="brass"
                              size="sm"
                              onClick={() => {
                                setSelectedApp(app);
                                setConvertModalOpen(true);
                              }}
                            >
                              Convert to Student
                              <ArrowRight className="w-3.5 h-3.5 ml-1" />
                            </Button>
                          )}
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

      {/* Convert to Student Record Modal */}
      {selectedApp && (
        <ConvertToStudentModal
          open={convertModalOpen}
          onOpenChange={setConvertModalOpen}
          application={selectedApp}
          classesList={classesList ?? []}
          onSuccess={() => {
            qc.invalidateQueries({ queryKey: ['admissions'] });
            qc.invalidateQueries({ queryKey: ['students'] });
            setConvertModalOpen(false);
          }}
        />
      )}

      {/* New Enquiry Modal */}
      <NewEnquiryModal
        open={newEnquiryOpen}
        onOpenChange={setNewEnquiryOpen}
        classesList={classesList ?? []}
        onSuccess={() => {
          qc.invalidateQueries({ queryKey: ['admissions', 'enquiries'] });
          setNewEnquiryOpen(false);
        }}
      />
    </div>
  );
}

/**
 * One-Click Conversion Modal
 */
function ConvertToStudentModal({
  open,
  onOpenChange,
  application,
  classesList,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  application: ApplicationItem;
  classesList: ClassItem[];
  onSuccess: () => void;
}) {
  const [classId, setClassId] = useState(application.seekingClassId ?? classesList[0]?.id ?? '');
  const [sectionId, setSectionId] = useState('');
  const [admissionNo, setAdmissionNo] = useState(`THA/2025/${Math.floor(1000 + Math.random() * 9000)}`);
  const [rollNo, setRollNo] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: sections } = useQuery({
    queryKey: ['academics', 'sections', classId],
    queryFn: () => api.get<SectionItem[]>(`/api/academics/sections?classId=${classId}`),
    enabled: Boolean(classId),
  });

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await api.post('/api/admissions/convert-to-student', {
        applicationId: application.id,
        classId,
        sectionId: sectionId || sections?.[0]?.id || 'sec_default',
        academicYearId: 'ay_2025_2026',
        admissionNo,
        rollNo: rollNo || undefined,
      });
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to convert application to student.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="One-Click Convert Application to Student Record">
      <form onSubmit={handleConvert} className="space-y-4">
        {error && (
          <div className="p-3 bg-[var(--oxblood-soft)] border border-[var(--oxblood)]/40 rounded text-xs text-[var(--oxblood)]">
            {error}
          </div>
        )}

        <div className="p-3 rounded border border-[var(--hairline)] bg-[var(--paper)]/50 text-xs">
          <div className="font-medium text-[var(--ink)]">
            {application.applicantFirstName} {application.applicantLastName} (DOB: {application.dob})
          </div>
          <div className="text-[var(--muted-ink)] font-mono mt-0.5">
            Father: {application.fatherName} • Phone: {application.fatherPhone}
          </div>
        </div>

        <Field id="conv-adm" label="Auto-Generated Admission Number (Configurable Pattern)" required>
          <Input id="conv-adm" value={admissionNo} onChange={(e) => setAdmissionNo(e.target.value)} required />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field id="conv-class" label="Assigned Class" required>
            <Select id="conv-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
              {classesList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field id="conv-sec" label="Section" required>
            <Select id="conv-sec" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
              {sections?.map((s) => (
                <option key={s.id} value={s.id}>
                  Section {s.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field id="conv-roll" label="Assigned Roll Number (Optional)">
          <Input id="conv-roll" placeholder="e.g. 18" value={rollNo} onChange={(e) => setRollNo(e.target.value)} />
        </Field>

        <div className="flex justify-end gap-2 pt-4 border-t border-[var(--hairline)]">
          <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="brass" type="submit" loading={loading}>
            Generate Record & Confirm Enrollment
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * Record New Enquiry Modal
 */
function NewEnquiryModal({
  open,
  onOpenChange,
  classesList,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  classesList: ClassItem[];
  onSuccess: () => void;
}) {
  const [studentName, setStudentName] = useState('');
  const [parentName, setParentName] = useState('');
  const [phone, setPhone] = useState('+91');
  const [email, setEmail] = useState('');
  const [seekingClassId, setSeekingClassId] = useState(classesList[0]?.id ?? '');
  const [source, setSource] = useState('walk_in');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await api.post('/api/admissions/enquiries', {
        studentName,
        parentName,
        phone,
        email: email || undefined,
        seekingClassId: seekingClassId || classesList[0]?.id,
        academicYearId: 'ay_2025_2026',
        source,
      });
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to record enquiry.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Record Prospective Admission Enquiry">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-[var(--oxblood-soft)] border border-[var(--oxblood)]/40 rounded text-xs text-[var(--oxblood)]">
            {error}
          </div>
        )}

        <Field id="enq-stu" label="Candidate Student Full Name" required>
          <Input id="enq-stu" value={studentName} onChange={(e) => setStudentName(e.target.value)} required />
        </Field>

        <Field id="enq-par" label="Parent / Guardian Name" required>
          <Input id="enq-par" value={parentName} onChange={(e) => setParentName(e.target.value)} required />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field id="enq-phone" label="Phone (+91 format)" required>
            <Input id="enq-phone" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </Field>
          <Field id="enq-email" label="Email Address">
            <Input id="enq-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field id="enq-class" label="Seeking Admission To Class" required>
            <Select id="enq-class" value={seekingClassId} onChange={(e) => setSeekingClassId(e.target.value)}>
              {classesList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="enq-source" label="Enquiry Source" required>
            <Select id="enq-source" value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="walk_in">Walk-in Visit</option>
              <option value="website">School Website</option>
              <option value="referral">Parent Referral</option>
              <option value="advertisement">Print Advertisement</option>
            </Select>
          </Field>
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-[var(--hairline)]">
          <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" loading={loading}>
            Record In Pipeline
          </Button>
        </div>
      </form>
    </Modal>
  );
}

