import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PageHeader,
  Button,
  Select,
  Badge,
  Modal,
  Field,
} from '@edugex/ui';
import { api } from '../lib/api';

interface AcademicClass {
  id: string;
  name: string;
  displayOrder: number;
  stage: string;
}

interface AcademicSection {
  id: string;
  name: string;
  classId: string;
  className?: string;
  classTeacherId?: string | null;
  classTeacherName?: string | null;
}

interface AcademicSubject {
  id: string;
  name: string;
  code: string;
  type: string;
  isElective?: boolean;
}

interface AcademicFaculty {
  id: string;
  firstName: string;
  lastName: string;
  empCode: string;
  designation: string;
  department: string;
}

export function Academics() {
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState<'classes' | 'subjects' | 'mappings'>('classes');

  // Fetch classes
  const { data: classesList } = useQuery({
    queryKey: ['academics', 'classes'],
    queryFn: () => api.get<AcademicClass[]>('/api/academics/classes'),
  });

  // Fetch all sections
  const { data: sectionsList } = useQuery({
    queryKey: ['academics', 'sections', 'all'],
    queryFn: () => api.get<AcademicSection[]>('/api/academics/sections'),
  });

  // Fetch all subjects
  const { data: subjectsList } = useQuery({
    queryKey: ['academics', 'subjects'],
    queryFn: () => api.get<AcademicSubject[]>('/api/academics/subjects'),
  });

  // Fetch staff for assignment dropdown
  const { data: staffData } = useQuery({
    queryKey: ['staff', 'faculty-list'],
    queryFn: () => api.get<{ items: AcademicFaculty[] }>('/api/staff?limit=100&isTeaching=true'),
  });

  const faculty: AcademicFaculty[] = staffData?.items ?? [];

  // Assign class teacher state
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedSection, setSelectedSection] = useState<AcademicSection | null>(null);
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [assignLoading, setAssignLoading] = useState(false);

  const handleAssignClassTeacher = async () => {
    if (!selectedSection || !selectedTeacherId) return;
    setAssignLoading(true);
    try {
      await api.post('/api/academics/assign-class-teacher', {
        sectionId: selectedSection.id,
        teacherId: selectedTeacherId,
      });
      await qc.invalidateQueries({ queryKey: ['academics', 'sections'] });
      setAssignModalOpen(false);
    } catch (err) {
      console.error(err);
    } finally {
      setAssignLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Structure & Subject Mapping"
        description="Configure standard stages, class sections, subjects curriculum, and faculty allocations."
      />

      <div className="border-b border-[var(--hairline)] flex gap-4 text-xs font-mono uppercase tracking-wider">
        <button
          type="button"
          onClick={() => setActiveTab('classes')}
          className={`pb-2.5 font-medium transition-colors border-b-2 ${
            activeTab === 'classes'
              ? 'border-[var(--brass)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          Classes & Sections ({classesList?.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('subjects')}
          className={`pb-2.5 font-medium transition-colors border-b-2 ${
            activeTab === 'subjects'
              ? 'border-[var(--brass)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          Curriculum Subjects ({subjectsList?.length ?? 0})
        </button>
      </div>

      {activeTab === 'classes' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {classesList?.map((cls) => {
              const classSections = sectionsList?.filter((s) => s.classId === cls.id) ?? [];
              return (
                <div key={cls.id} className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-4">
                  <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-3 mb-3">
                    <div>
                      <h3 className="font-serif font-medium text-base text-[var(--ink)]">{cls.name}</h3>
                      <span className="text-[10px] font-mono uppercase text-[var(--muted-ink)]">{cls.stage}</span>
                    </div>
                    <Badge tone="neutral">{classSections.length} Sections</Badge>
                  </div>

                  <div className="space-y-2">
                    {classSections.map((sec) => {
                      const classTeacher = faculty.find((f: AcademicFaculty) => f.id === sec.classTeacherId);
                      return (
                        <div
                          key={sec.id}
                          className="p-2.5 rounded border border-[var(--hairline)] bg-[var(--paper)]/50 text-xs flex items-center justify-between"
                        >
                          <div>
                            <span className="font-medium text-[var(--ink)]">Section {sec.name}</span>
                            <span className="text-[11px] text-[var(--muted-ink)] font-mono block">
                              Class Teacher: {classTeacher ? `${classTeacher.firstName} ${classTeacher.lastName}` : 'Unassigned'}
                            </span>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => {
                              setSelectedSection(sec);
                              setSelectedTeacherId(sec.classTeacherId ?? '');
                              setAssignModalOpen(true);
                            }}
                          >
                            Assign Teacher
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'subjects' && (
        <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--hairline)] bg-[var(--paper)]/50 font-mono text-[11px] text-[var(--muted-ink)] uppercase">
                  <th className="p-3">Subject Code</th>
                  <th className="p-3">Subject Name</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Elective</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hairline)]">
                {subjectsList?.map((s) => (
                  <tr key={s.id} className="hover:bg-[var(--paper)]/40 transition-colors">
                    <td className="p-3 font-mono font-medium text-[var(--ink)]">{s.code}</td>
                    <td className="p-3 font-medium text-[var(--ink)]">{s.name}</td>
                    <td className="p-3 font-mono text-[var(--muted-ink)] uppercase">{s.type}</td>
                    <td className="p-3">
                      <Badge tone={s.isElective ? 'brass' : 'neutral'}>
                        {s.isElective ? 'Elective Choice' : 'Compulsory Core'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Class Teacher Assignment Dialog */}
      <Modal open={assignModalOpen} onOpenChange={setAssignModalOpen} title="Assign Section Class Teacher">
        <div className="space-y-4">
          <p className="text-xs text-[var(--muted-ink)]">
            Designate the primary class teacher for Section <strong>{selectedSection?.name}</strong>. The class teacher oversees attendance, conduct, and marks verification.
          </p>

          <Field id="assign-teacher" label="Select Teaching Faculty" required>
            <Select id="assign-teacher" value={selectedTeacherId} onChange={(e) => setSelectedTeacherId(e.target.value)}>
              <option value="">-- Choose Faculty Member --</option>
              {faculty.map((f: AcademicFaculty) => (
                <option key={f.id} value={f.id}>
                  {f.firstName} {f.lastName} ({f.designation} - {f.department})
                </option>
              ))}
            </Select>
          </Field>

          <div className="flex justify-end gap-2 pt-4 border-t border-[var(--hairline)]">
            <Button variant="outline" size="sm" onClick={() => setAssignModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" loading={assignLoading} onClick={handleAssignClassTeacher}>
              Confirm Assignment
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

