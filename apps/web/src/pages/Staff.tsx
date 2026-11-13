import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Download, Search } from 'lucide-react';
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

interface StaffItem {
  id: string;
  empCode: string;
  firstName: string;
  lastName: string;
  designation: string;
  department: string;
  email: string;
  phone: string;
  status: string;
}

export function Staff() {
  const qc = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [isTeaching, setIsTeaching] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['staff', page, search, department, isTeaching],
    queryFn: () => {
      const q = new URLSearchParams();
      q.set('page', String(page));
      q.set('limit', '15');
      if (search) q.set('search', search);
      if (department) q.set('department', department);
      if (isTeaching) q.set('isTeaching', isTeaching);
      return api.get<{ items: StaffItem[]; pagination: { page: number; limit: number; total: number; totalPages: number } }>(`/api/staff?${q.toString()}`);
    },
  });

  const staff: StaffItem[] = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Faculty & Staff Directory"
        description="Official master directory of teaching faculty, coordinators, and administrative personnel."
        actions={
          <div className="flex items-center gap-2">
            <a href="/api/import-export/staff/export" download>
              <Button variant="outline" size="sm">
                <Download className="w-3.5 h-3.5 mr-1" />
                Export Staff CSV
              </Button>
            </a>
            <Button variant="primary" size="sm" onClick={() => setAddModalOpen(true)}>
              <Plus className="w-3.5 h-3.5 mr-1" />
              Add Staff Member
            </Button>
          </div>
        }
      />

      {/* Filter Ledger */}
      <div className="p-3 border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Input
          placeholder="Search by faculty name, designation, or employee code…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          prefixNode={<Search className="w-3.5 h-3.5 text-[var(--muted-ink)]" />}
        />

        <Select
          value={department}
          onChange={(e) => {
            setDepartment(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Departments</option>
          <option value="Science">Science</option>
          <option value="Mathematics">Mathematics</option>
          <option value="Languages">Languages</option>
          <option value="Social Studies">Social Studies</option>
          <option value="Commerce">Commerce</option>
          <option value="Primary">Primary</option>
          <option value="Sports">Sports</option>
          <option value="Arts">Arts</option>
        </Select>

        <Select
          value={isTeaching}
          onChange={(e) => {
            setIsTeaching(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Staff Roles</option>
          <option value="true">Teaching Faculty Only</option>
          <option value="false">Non-Teaching Staff Only</option>
        </Select>
      </div>

      {/* Staff Table */}
      <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] overflow-hidden">
        {isLoading ? (
          <div className="p-16 flex justify-center">
            <Spinner label="Loading faculty master records…" />
          </div>
        ) : staff.length === 0 ? (
          <EmptyState
            title="No staff members found"
            description="No employee records match the active criteria."
            action={
              <Button variant="outline" size="sm" onClick={() => setAddModalOpen(true)}>
                Add Staff Member
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--hairline)] bg-[var(--paper)]/50 font-mono text-[11px] text-[var(--muted-ink)] uppercase">
                  <th className="p-3">Emp Code</th>
                  <th className="p-3">Staff Name</th>
                  <th className="p-3">Designation</th>
                  <th className="p-3">Department</th>
                  <th className="p-3">Contact Email</th>
                  <th className="p-3">Phone</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hairline)]">
                {staff.map((s: StaffItem) => (
                  <tr key={s.id} className="hover:bg-[var(--paper)]/40 transition-colors">
                    <td className="p-3 font-mono font-medium text-[var(--ink)]">{s.empCode}</td>
                    <td className="p-3 font-medium text-[var(--ink)]">
                      {s.firstName} {s.lastName}
                    </td>
                    <td className="p-3 text-[var(--ink)]">{s.designation}</td>
                    <td className="p-3 font-mono text-[var(--muted-ink)]">{s.department}</td>
                    <td className="p-3 font-mono text-[var(--muted-ink)]">{s.email}</td>
                    <td className="p-3 font-mono tabular-nums text-[var(--muted-ink)]">{s.phone}</td>
                    <td className="p-3">
                      <Badge tone={s.status === 'active' ? 'forest' : 'neutral'}>{s.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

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

      {/* Add Staff Modal */}
      <AddStaffModal
        open={addModalOpen}
        onOpenChange={setAddModalOpen}
        onSuccess={() => {
          qc.invalidateQueries({ queryKey: ['staff'] });
          setAddModalOpen(false);
        }}
      />
    </div>
  );
}

function AddStaffModal({
  open,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSuccess: () => void;
}) {
  const [empCode, setEmpCode] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+91');
  const [designation, setDesignation] = useState('TGT Teacher');
  const [department, setDepartment] = useState('Science');
  const [joiningDate, setJoiningDate] = useState('2024-07-01');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isTeaching = true;
  const gender = 'female';
  const dob = '1988-06-15';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await api.post('/api/staff', {
        empCode: empCode || `EMP${Math.floor(200 + Math.random() * 800)}`,
        firstName,
        lastName,
        email,
        phone,
        designation,
        department,
        isTeaching,
        joiningDate,
        gender,
        dob,
        qualifications: [{ degree: 'B.Ed. / Master Degree', institution: 'Delhi University', year: 2012 }],
        status: 'active',
      });
      onSuccess();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to add staff member.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Register New Faculty Member" wide>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-[var(--oxblood-soft)] border border-[var(--oxblood)]/40 rounded text-xs text-[var(--oxblood)]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field id="stf-fn" label="First Name" required>
            <Input id="stf-fn" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
          </Field>
          <Field id="stf-ln" label="Last Name" required>
            <Input id="stf-ln" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
          </Field>
          <Field id="stf-code" label="Employee Code (e.g. EMP145)">
            <Input id="stf-code" placeholder="Leave empty to auto-generate" value={empCode} onChange={(e) => setEmpCode(e.target.value)} />
          </Field>
          <Field id="stf-email" label="Official Email Address" required>
            <Input id="stf-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field id="stf-phone" label="Mobile Phone (+91 format)" required>
            <Input id="stf-phone" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </Field>
          <Field id="stf-desig" label="Designation / Post" required>
            <Input id="stf-desig" value={designation} onChange={(e) => setDesignation(e.target.value)} required />
          </Field>
          <Field id="stf-dept" label="Department" required>
            <Select id="stf-dept" value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option value="Science">Science</option>
              <option value="Mathematics">Mathematics</option>
              <option value="Languages">Languages</option>
              <option value="Social Studies">Social Studies</option>
              <option value="Commerce">Commerce</option>
              <option value="Primary">Primary</option>
              <option value="Administration">Administration</option>
            </Select>
          </Field>
          <Field id="stf-join" label="Joining Date" required>
            <Input id="stf-join" type="date" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} required />
          </Field>
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-[var(--hairline)]">
          <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" loading={loading}>
            Save Faculty Record
          </Button>
        </div>
      </form>
    </Modal>
  );
}

