import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Download,
  Search,
  Eye,
  Shield,
  MapPin,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Input,
  Select,
  Badge,
  Modal,
  Drawer,
  Field,
  Spinner,
  EmptyState,
} from '@edugex/ui';
import { api } from '../lib/api';

interface StudentClassItem {
  id: string;
  name: string;
}

interface StudentSectionItem {
  id: string;
  name: string;
}

interface StudentRecord {
  id: string;
  admissionNo: string;
  rollNo?: string | null;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  dob: string;
  gender: string;
  bloodGroup?: string | null;
  category: string;
  className: string;
  sectionName: string;
  houseName?: string | null;
  houseColor?: string | null;
  status: string;
}

interface GuardianDetail {
  id: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  relation?: string;
  relationship?: string;
  phone: string;
  email?: string;
  occupation?: string;
  isPrimary: boolean;
}

interface SiblingDetail {
  id: string;
  admissionNo: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  className?: string;
  sectionName?: string;
}

interface StudentDetailRecord extends StudentRecord {
  penNumber?: string | null;
  medicalNotes?: string | null;
  addressJson?: string | null;
  address?: {
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    pincode?: string;
    country?: string;
  };
  guardians?: GuardianDetail[];
  siblings?: SiblingDetail[];
}

export function Students() {
  const qc = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('active');

  // Detail Drawer state
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Fetch classes for filter dropdown
  const { data: classesList } = useQuery({
    queryKey: ['academics', 'classes'],
    queryFn: () => api.get<StudentClassItem[]>('/api/academics/classes'),
  });

  // Fetch sections for filter dropdown
  const { data: sectionsList } = useQuery({
    queryKey: ['academics', 'sections', selectedClass],
    queryFn: () => api.get<StudentSectionItem[]>(`/api/academics/sections${selectedClass ? `?classId=${selectedClass}` : ''}`),
    enabled: Boolean(selectedClass),
  });

  // Fetch students with server-side pagination & filtering
  const { data, isLoading } = useQuery({
    queryKey: ['students', page, search, selectedClass, selectedSection, selectedStatus],
    queryFn: () => {
      const q = new URLSearchParams();
      q.set('page', String(page));
      q.set('limit', '15');
      if (search) q.set('search', search);
      if (selectedClass) q.set('classId', selectedClass);
      if (selectedSection) q.set('sectionId', selectedSection);
      if (selectedStatus) q.set('status', selectedStatus);
      return api.get<{ items: StudentRecord[]; pagination: { page: number; limit: number; total: number; totalPages: number } }>(`/api/students?${q.toString()}`);
    },
  });

  // Fetch single student detail when drawer opens
  const { data: studentDetail, isLoading: detailLoading } = useQuery({
    queryKey: ['students', 'detail', selectedStudentId],
    queryFn: () => api.get<StudentDetailRecord>(`/api/students/${selectedStudentId}`),
    enabled: Boolean(selectedStudentId),
  });

  const students: StudentRecord[] = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Master Directory"
        description="Comprehensive official student records, roll numbers, guardian relationships, and verified certificates."
        actions={
          <div className="flex items-center gap-2">
            <a href="/api/import-export/students/export" download>
              <Button variant="outline" size="sm">
                <Download className="w-3.5 h-3.5 mr-1" />
                Export CSV
              </Button>
            </a>
            <Button variant="primary" size="sm" onClick={() => setAddModalOpen(true)}>
              <Plus className="w-3.5 h-3.5 mr-1" />
              Enroll Student
            </Button>
          </div>
        }
      />

      {/* Filter Ledger Bar */}
      <div className="p-3 border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] grid grid-cols-1 sm:grid-cols-4 gap-3">
        <Input
          placeholder="Search by student name or admission no…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          prefixNode={<Search className="w-3.5 h-3.5 text-[var(--muted-ink)]" />}
        />

        <Select
          value={selectedClass}
          onChange={(e) => {
            setSelectedClass(e.target.value);
            setSelectedSection('');
            setPage(1);
          }}
        >
          <option value="">All Classes</option>
          {classesList?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>

        <Select
          value={selectedSection}
          disabled={!selectedClass}
          onChange={(e) => {
            setSelectedSection(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Sections</option>
          {sectionsList?.map((s) => (
            <option key={s.id} value={s.id}>
              Section {s.name}
            </option>
          ))}
        </Select>

        <Select
          value={selectedStatus}
          onChange={(e) => {
            setSelectedStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="active">Active Enrolled</option>
          <option value="transferred">Transferred (TC)</option>
          <option value="all">All Statuses</option>
        </Select>
      </div>

      {/* Student Records Table */}
      <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] overflow-hidden">
        {isLoading ? (
          <div className="p-16 flex justify-center">
            <Spinner label="Loading student directory ledger…" />
          </div>
        ) : students.length === 0 ? (
          <EmptyState
            title="No students found"
            description="No student records match the active filters or search terms."
            action={
              <Button variant="outline" size="sm" onClick={() => setAddModalOpen(true)}>
                Enroll New Student
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--hairline)] bg-[var(--paper)]/50 font-mono text-[11px] text-[var(--muted-ink)] uppercase">
                  <th className="p-3">Admission No</th>
                  <th className="p-3">Roll No</th>
                  <th className="p-3">Student Name</th>
                  <th className="p-3">Class & Sec</th>
                  <th className="p-3">Gender</th>
                  <th className="p-3">House</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hairline)]">
                {students.map((s: StudentRecord) => (
                  <tr
                    key={s.id}
                    onClick={() => setSelectedStudentId(s.id)}
                    className="hover:bg-[var(--paper)]/40 transition-colors cursor-pointer"
                  >
                    <td className="p-3 font-mono font-medium text-[var(--ink)]">{s.admissionNo}</td>
                    <td className="p-3 font-mono tabular-nums">{s.rollNo ?? '-'}</td>
                    <td className="p-3 font-medium text-[var(--ink)]">
                      {s.firstName} {s.lastName}
                    </td>
                    <td className="p-3 font-mono">
                      {s.className} - {s.sectionName}
                    </td>
                    <td className="p-3 capitalize">{s.gender}</td>
                    <td className="p-3">
                      {s.houseName ? (
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.houseColor ?? '#A8771E' }} />
                          {s.houseName}
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="p-3">
                      <Badge tone={s.status === 'active' ? 'forest' : 'neutral'}>{s.status}</Badge>
                    </td>
                    <td className="p-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedStudentId(s.id);
                        }}
                      >
                        <Eye className="w-3.5 h-3.5 mr-1 text-[var(--muted-ink)]" />
                        Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Server-Side Pagination Bar */}
        {pagination && pagination.totalPages > 1 && (
          <div className="p-3 border-t border-[var(--hairline)] flex items-center justify-between text-xs font-mono text-[var(--muted-ink)] bg-[var(--paper)]/30">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Student Profile Drawer */}
      <Drawer
        open={Boolean(selectedStudentId)}
        onOpenChange={(open) => !open && setSelectedStudentId(null)}
        title="Official Student Master Ledger"
      >
        {detailLoading || !studentDetail ? (
          <div className="py-20 flex justify-center">
            <Spinner label="Loading student record details…" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Header info */}
            <div className="flex items-start justify-between border-b border-[var(--hairline)] pb-4">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--brass)] font-semibold">
                  Pupil Record
                </span>
                <h2 className="font-serif text-2xl font-medium text-[var(--ink)]">
                  {studentDetail.firstName} {studentDetail.lastName}
                </h2>
                <div className="text-xs font-mono text-[var(--muted-ink)] mt-1">
                  Adm: {studentDetail.admissionNo} • Class: {studentDetail.className} - {studentDetail.sectionName}
                </div>
              </div>
              <Badge tone={studentDetail.status === 'active' ? 'forest' : 'neutral'}>
                {studentDetail.status}
              </Badge>
            </div>

            {/* Core particulars */}
            <div>
              <h4 className="text-xs font-mono uppercase tracking-wider text-[var(--muted-ink)] mb-2 font-semibold">
                Personal & Academic Details
              </h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 bg-[var(--paper)]/50 rounded border border-[var(--hairline)]">
                  <span className="text-[10px] text-[var(--muted-ink)] block font-mono">Date of Birth</span>
                  <span className="font-mono font-medium text-[var(--ink)]">{studentDetail.dob}</span>
                </div>
                <div className="p-2.5 bg-[var(--paper)]/50 rounded border border-[var(--hairline)]">
                  <span className="text-[10px] text-[var(--muted-ink)] block font-mono">Gender</span>
                  <span className="font-medium text-[var(--ink)] capitalize">{studentDetail.gender}</span>
                </div>
                <div className="p-2.5 bg-[var(--paper)]/50 rounded border border-[var(--hairline)]">
                  <span className="text-[10px] text-[var(--muted-ink)] block font-mono">Blood Group</span>
                  <span className="font-mono font-medium text-[var(--ink)]">{studentDetail.bloodGroup ?? 'Not Recorded'}</span>
                </div>
                <div className="p-2.5 bg-[var(--paper)]/50 rounded border border-[var(--hairline)]">
                  <span className="text-[10px] text-[var(--muted-ink)] block font-mono">House</span>
                  <span className="font-medium text-[var(--ink)]">{studentDetail.houseName ?? 'None'}</span>
                </div>
              </div>
            </div>

            {/* Address */}
            <div>
              <h4 className="text-xs font-mono uppercase tracking-wider text-[var(--muted-ink)] mb-2 font-semibold flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[var(--brass)]" />
                Residential Address
              </h4>
              <div className="p-3 rounded border border-[var(--hairline)] bg-[var(--paper)]/40 text-xs">
                <div>{studentDetail.address?.line1}</div>
                {studentDetail.address?.line2 && <div>{studentDetail.address.line2}</div>}
                <div className="font-mono text-[11px] text-[var(--muted-ink)] mt-1">
                  {studentDetail.address?.city}, {studentDetail.address?.state} - {studentDetail.address?.pincode}
                </div>
              </div>
            </div>

            {/* Guardians */}
            <div>
              <h4 className="text-xs font-mono uppercase tracking-wider text-[var(--muted-ink)] mb-2 font-semibold flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[var(--brass)]" />
                Linked Guardians ({studentDetail.guardians?.length ?? 0})
              </h4>
              <div className="space-y-2">
                {studentDetail.guardians?.map((g: GuardianDetail) => (
                  <div key={g.id} className="p-3 rounded border border-[var(--hairline)] bg-[var(--paper)]/40 text-xs flex items-center justify-between">
                    <div>
                      <span className="font-medium text-[var(--ink)] block">
                        {g.name} ({g.relation})
                      </span>
                      <span className="font-mono text-[11px] text-[var(--muted-ink)]">
                        Phone: {g.phone} {g.email ? `• ${g.email}` : ''}
                      </span>
                    </div>
                    {g.isPrimary && <Badge tone="brass">Primary</Badge>}
                  </div>
                ))}
              </div>
            </div>

            {/* Siblings Link */}
            <div>
              <h4 className="text-xs font-mono uppercase tracking-wider text-[var(--muted-ink)] mb-2 font-semibold">
                Siblings Enrolled in School ({studentDetail.siblings?.length ?? 0})
              </h4>
              {studentDetail.siblings?.length === 0 ? (
                <p className="text-xs text-[var(--muted-ink)]">No sibling links recorded.</p>
              ) : (
                <div className="space-y-2">
                  {studentDetail.siblings?.map((sib: SiblingDetail) => (
                    <div key={sib.id} className="p-2.5 rounded border border-[var(--hairline)] bg-[var(--paper)] text-xs flex items-center justify-between">
                      <span className="font-medium">{sib.name}</span>
                      <span className="font-mono text-[11px] text-[var(--muted-ink)]">
                        {sib.className} - {sib.sectionName} (Adm: {sib.admissionNo})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Add Student Modal */}
      <AddStudentModal
        open={addModalOpen}
        onOpenChange={setAddModalOpen}
        classesList={classesList ?? []}
        onSuccess={() => {
          qc.invalidateQueries({ queryKey: ['students'] });
          setAddModalOpen(false);
        }}
      />
    </div>
  );
}

/**
 * Add Student Modal Form Component
 */
function AddStudentModal({
  open,
  onOpenChange,
  classesList,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  classesList: StudentClassItem[];
  onSuccess: () => void;
}) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [admissionNo, setAdmissionNo] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [dob, setDob] = useState('2015-05-10');
  const [gender, setGender] = useState('male');
  const [classId, setClassId] = useState(classesList[0]?.id ?? '');
  const [sectionId, setSectionId] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [pincode, setPincode] = useState('110022');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const bloodGroup = 'B+';
  const city = 'New Delhi';

  // Fetch sections for chosen class
  const { data: sections } = useQuery({
    queryKey: ['academics', 'sections', classId],
    queryFn: () => api.get<StudentSectionItem[]>(`/api/academics/sections?classId=${classId}`),
    enabled: Boolean(classId),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await api.post('/api/students', {
        admissionNo: admissionNo || `THA/2025/${Math.floor(1000 + Math.random() * 9000)}`,
        rollNo: rollNo || undefined,
        firstName,
        lastName,
        dob,
        gender,
        bloodGroup,
        classId: classId || classesList[0]?.id,
        sectionId: sectionId || sections?.[0]?.id || 'sec_default',
        academicYearId: 'ay_2025_2026',
        address: {
          line1: addressLine || 'Sample Residence Road',
          city,
          state: 'Delhi',
          pincode,
          country: 'India',
        },
        status: 'active',
      });
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to enroll student.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Enroll New Student Master Record" wide>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-[var(--oxblood-soft)] border border-[var(--oxblood)]/40 rounded text-xs text-[var(--oxblood)]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field id="stu-fn" label="First Name" required>
            <Input id="stu-fn" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
          </Field>
          <Field id="stu-ln" label="Last Name" required>
            <Input id="stu-ln" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
          </Field>
          <Field id="stu-adm" label="Admission No (Leave blank to auto-generate)">
            <Input id="stu-adm" placeholder="e.g. THA/2025/0402" value={admissionNo} onChange={(e) => setAdmissionNo(e.target.value)} />
          </Field>
          <Field id="stu-roll" label="Roll Number">
            <Input id="stu-roll" placeholder="e.g. 15" value={rollNo} onChange={(e) => setRollNo(e.target.value)} />
          </Field>
          <Field id="stu-dob" label="Date of Birth" required>
            <Input id="stu-dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} required />
          </Field>
          <Field id="stu-gender" label="Gender" required>
            <Select id="stu-gender" value={gender} onChange={(e) => setGender(e.target.value)}>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </Select>
          </Field>
          <Field id="stu-class" label="Class" required>
            <Select id="stu-class" value={classId} onChange={(e) => setClassId(e.target.value)}>
              {classesList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="stu-section" label="Section" required>
            <Select id="stu-section" value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
              {sections?.map((s) => (
                <option key={s.id} value={s.id}>
                  Section {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="stu-addr" label="Address Line 1" required>
            <Input id="stu-addr" value={addressLine} onChange={(e) => setAddressLine(e.target.value)} required />
          </Field>
          <Field id="stu-pin" label="PIN Code (6 digits)" required>
            <Input id="stu-pin" maxLength={6} value={pincode} onChange={(e) => setPincode(e.target.value)} required />
          </Field>
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-[var(--hairline)]">
          <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" loading={loading}>
            Save Student Record
          </Button>
        </div>
      </form>
    </Modal>
  );
}

