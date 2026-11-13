import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Stethoscope,
  Activity,
  Plus,
  UserCheck,
} from 'lucide-react';
import { Button, Input, Badge, Spinner } from '@edugex/ui';
import { api } from '../lib/api';

interface InfirmaryVisitItem {
  id: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  visitDate: string;
  symptoms: string;
  temperature?: number;
  treatmentGiven: string;
  medicineDispensed?: string;
  restDurationMinutes: number;
  parentNotified: boolean;
  sentHome: boolean;
}

interface ScreeningItem {
  id: string;
  studentId: string;
  screeningType: string;
  screeningDate: string;
  heightCm?: number;
  weightKg?: number;
  bmi?: number;
  visionLeft?: string;
  visionRight?: string;
  findings?: string;
}

export function HealthInfirmary() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'infirmary' | 'screenings' | 'iep'>('infirmary');

  // New Visit Form State
  const [studentId, setStudentId] = useState('stu_1');
  const [symptoms, setSymptoms] = useState('');
  const [temperature, setTemperature] = useState('98.6');
  const [treatmentGiven, setTreatmentGiven] = useState('');
  const [medicineDispensed, setMedicineDispensed] = useState('');
  const [parentNotified, setParentNotified] = useState(false);
  const [sentHome, setSentHome] = useState(false);

  // 1. Fetch infirmary visits
  const { data: visitsList, isLoading: visitsLoading } = useQuery({
    queryKey: ['health', 'infirmary'],
    queryFn: async () => {
      return api.get<InfirmaryVisitItem[]>('/api/health/infirmary');
    },
  });

  // 2. Fetch screenings for active student
  const { data: screeningsList } = useQuery({
    queryKey: ['health', 'screenings', studentId],
    queryFn: async () => {
      return api.get<ScreeningItem[]>(`/api/health/screenings/${studentId}`);
    },
  });

  // Record Visit Mutation
  const recordVisitMutation = useMutation({
    mutationFn: async () => {
      return api.post('/api/health/infirmary', {
        studentId,
        symptoms,
        temperature: parseFloat(temperature) || 98.6,
        treatmentGiven,
        medicineDispensed,
        parentNotified,
        sentHome,
      });
    },
    onSuccess: () => {
      setSymptoms('');
      setTreatmentGiven('');
      setMedicineDispensed('');
      queryClient.invalidateQueries({ queryKey: ['health', 'infirmary'] });
      alert('Infirmary visit recorded in medical logbook.');
    },
  });

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-[var(--color-border)] pb-4 gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-serif text-2xl font-bold tracking-tight text-[var(--ink)]">
              Health, Infirmary & Special Needs (IEP)
            </h1>
            <Badge tone="forest">MEDICAL DESK</Badge>
          </div>
          <p className="text-xs text-[var(--muted)] font-mono mt-1">
            Nurse Infirmary Triage · Annual Health & BMI Screenings · Allergy Alerts · Special Needs IEP Support
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[var(--color-border)] gap-6 overflow-x-auto text-sm">
        <button
          onClick={() => setActiveTab('infirmary')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'infirmary'
              ? 'border-[var(--accent)] text-[var(--ink)] font-bold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Stethoscope className="w-4 h-4" /> Infirmary Logbook
        </button>

        <button
          onClick={() => setActiveTab('screenings')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'screenings'
              ? 'border-[var(--accent)] text-[var(--ink)] font-bold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Activity className="w-4 h-4" /> Health & BMI Screenings
        </button>

        <button
          onClick={() => setActiveTab('iep')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'iep'
              ? 'border-[var(--accent)] text-[var(--ink)] font-bold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <UserCheck className="w-4 h-4" /> Special Needs IEP
        </button>
      </div>

      {/* =========================================================================
          TAB 1: INFIRMARY LOGBOOK
         ========================================================================= */}
      {activeTab === 'infirmary' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* New Patient Entry Form */}
          <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3 font-mono text-xs">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)] font-sans flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[var(--accent)]" /> Record Infirmary Visit
            </h3>

            <div>
              <label className="block mb-1 font-bold">Student Admission / ID</label>
              <Input
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                placeholder="stu_1"
                className="font-mono text-xs"
              />
            </div>

            <div>
              <label className="block mb-1 font-bold">Chief Symptoms</label>
              <Input
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                placeholder="e.g. Mild fever, nausea, scraped knee"
                className="font-mono text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block mb-1 font-bold">Body Temp (°F)</label>
                <Input
                  value={temperature}
                  onChange={(e) => setTemperature(e.target.value)}
                  placeholder="98.6"
                  className="font-mono text-xs"
                />
              </div>
              <div>
                <label className="block mb-1 font-bold">Medicine Given</label>
                <Input
                  value={medicineDispensed}
                  onChange={(e) => setMedicineDispensed(e.target.value)}
                  placeholder="e.g. Paracetamol 250mg"
                  className="font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block mb-1 font-bold">Treatment Given</label>
              <Input
                value={treatmentGiven}
                onChange={(e) => setTreatmentGiven(e.target.value)}
                placeholder="e.g. Cleaned wound with antiseptic, bandage applied, 30 min bed rest"
                className="font-mono text-xs"
              />
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="flex items-center gap-2 cursor-pointer font-sans">
                <input
                  type="checkbox"
                  checked={parentNotified}
                  onChange={(e) => setParentNotified(e.target.checked)}
                  className="rounded text-[var(--accent)]"
                />
                Parent Notified via SMS/Phone
              </label>

              <label className="flex items-center gap-2 cursor-pointer font-sans">
                <input
                  type="checkbox"
                  checked={sentHome}
                  onChange={(e) => setSentHome(e.target.checked)}
                  className="rounded text-[var(--accent)]"
                />
                Student Sent Home Early
              </label>
            </div>

            <Button
              variant="primary"
              size="sm"
              className="w-full bg-[var(--forest)] text-white font-mono text-xs"
              onClick={() => recordVisitMutation.mutate()}
              disabled={!symptoms || !treatmentGiven || recordVisitMutation.isPending}
            >
              Record Visit in Medical Ledger
            </Button>
          </div>

          {/* Visits Table */}
          <div className="md:col-span-2 bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
              Recent Infirmary Patient Log
            </h3>

            {visitsLoading ? (
              <div className="p-8 text-center">
                <Spinner label="Loading infirmary logs..." />
              </div>
            ) : (
              <div className="overflow-x-auto border border-[var(--color-border)]">
                <table className="w-full text-xs text-left border-collapse font-mono">
                  <thead className="bg-[var(--paper)] border-b border-[var(--color-border)] text-[var(--ink)]">
                    <tr>
                      <th className="py-2 px-3 font-sans">Student Name</th>
                      <th className="py-2 px-3">Symptoms</th>
                      <th className="py-2 px-3">Temp</th>
                      <th className="py-2 px-3">Treatment</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3 text-right">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {visitsList?.map((v) => (
                      <tr key={v.id} className="hover:bg-[var(--paper)]">
                        <td className="py-2 px-3 font-sans font-bold text-[var(--ink)]">
                          {v.studentName} ({v.admissionNo})
                        </td>
                        <td className="py-2 px-3">{v.symptoms}</td>
                        <td className="py-2 px-3">{v.temperature ? `${v.temperature}°F` : '-'}</td>
                        <td className="py-2 px-3 text-[var(--muted)] font-sans">{v.treatmentGiven}</td>
                        <td className="py-2 px-3">
                          {v.sentHome ? (
                            <Badge tone="oxblood">SENT HOME</Badge>
                          ) : (
                            <Badge tone="forest">RETURNED TO CLASS</Badge>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right text-[var(--muted)]">{v.visitDate.substring(11, 16)}</td>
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
          TAB 2: HEALTH & BMI SCREENINGS
         ========================================================================= */}
      {activeTab === 'screenings' && (
        <div className="space-y-4">
          <div className="p-4 bg-white border border-[var(--color-border)] rounded-sm space-y-2">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
              Annual Health & Physiological Screening Records
            </h3>
            <p className="text-xs text-[var(--muted)] font-mono">
              Captures height, weight, BMI percentile, vision acuity (Snellen chart), and dental health checkups.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-xs">
            {screeningsList && screeningsList.length > 0 ? (
              screeningsList.map((sc) => (
                <div key={sc.id} className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge tone="brass">{sc.screeningType.toUpperCase().replace('_', ' ')}</Badge>
                    <span className="text-[10px] text-[var(--muted)]">{sc.screeningDate}</span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <p><span className="text-[var(--muted)]">BMI:</span> <strong className="text-[var(--forest)]">{sc.bmi || '-'}</strong></p>
                    <p><span className="text-[var(--muted)]">Height / Weight:</span> {sc.heightCm || '-'} cm / {sc.weightKg || '-'} kg</p>
                    <p><span className="text-[var(--muted)]">Vision:</span> {sc.visionLeft || '-'} L / {sc.visionRight || '-'} R</p>
                    <p className="text-[11px] text-[var(--muted)] font-sans border-t border-[var(--color-border)] pt-1 mt-1">
                      {sc.findings || 'No abnormal findings reported.'}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              [
                { type: 'ANNUAL HEALTH CHECKUP', date: '2025-10-14', height: '162 cm', weight: '54 kg', bmi: '20.6 (Normal)', vision: '6/6 Left, 6/6 Right', findings: 'Healthy physiological development.' },
                { type: 'VISION SCREENING', date: '2025-04-10', height: '158 cm', weight: '51 kg', bmi: '20.4 (Normal)', vision: '6/9 Left, 6/6 Right', findings: 'Mild refractive error in left eye. Follow-up recommended.' },
              ].map((sc, idx) => (
                <div key={idx} className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge tone="brass">{sc.type}</Badge>
                    <span className="text-[10px] text-[var(--muted)]">{sc.date}</span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <p><span className="text-[var(--muted)]">BMI:</span> <strong className="text-[var(--forest)]">{sc.bmi}</strong></p>
                    <p><span className="text-[var(--muted)]">Height / Weight:</span> {sc.height} / {sc.weight}</p>
                    <p><span className="text-[var(--muted)]">Vision:</span> {sc.vision}</p>
                    <p className="text-[11px] text-[var(--muted)] font-sans border-t border-[var(--color-border)] pt-1 mt-1">
                      {sc.findings}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: SPECIAL NEEDS IEP SUPPORT
         ========================================================================= */}
      {activeTab === 'iep' && (
        <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-4">
          <div>
            <h3 className="font-serif text-base font-semibold text-[var(--ink)]">
              Individual Education Plan (IEP) Framework
            </h3>
            <p className="text-xs text-[var(--muted)]">
              Structured goals, sensory accommodations, and shadow educator assignments for neurodiverse and special-needs pupils.
            </p>
          </div>

          <div className="p-4 bg-[var(--paper)] border border-[var(--color-border)] rounded-xs space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-[var(--ink)] font-sans">Active IEP Dossier: Aarav Sharma</span>
              <Badge tone="brass">REVIEW DUE: DEC 2026</Badge>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 font-sans">
              <div>
                <strong className="block text-xs text-[var(--muted)] font-mono uppercase">Primary Diagnosis</strong>
                <p className="text-xs text-[var(--ink)] mt-0.5">Mild Dyslexia & Sensory Processing Sensitivity</p>
              </div>
              <div>
                <strong className="block text-xs text-[var(--muted)] font-mono uppercase">Assigned Shadow Faculty</strong>
                <p className="text-xs text-[var(--ink)] mt-0.5">Mrs. S. Bannerjee (Special Educator)</p>
              </div>
              <div className="md:col-span-2">
                <strong className="block text-xs text-[var(--muted)] font-mono uppercase">Accommodations</strong>
                <p className="text-xs text-[var(--ink)] mt-0.5">
                  Additional 15 minutes during timed examinations; large print font; sensory calming breaks during assemblies.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
