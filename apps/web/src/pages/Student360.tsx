import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Clock,
  Award,
  AlertTriangle,
  Lock,
  Download,
  Filter,
  TrendingUp,
} from 'lucide-react';
import { Button, Badge, Spinner } from '@edugex/ui';
import { api } from '../lib/api';
import { useSession } from '../lib/session';

interface StudentProfile {
  id: string;
  admissionNo: string;
  rollNo?: string | null;
  fullName: string;
  className: string;
  sectionName: string;
  dob: string;
  gender: string;
  bloodGroup?: string | null;
  houseName?: string | null;
  primaryGuardianName: string;
  guardianPhone: string;
}

interface TimelineItem {
  id: string;
  category: 'attendance' | 'exam' | 'homework' | 'conduct' | 'health' | 'fee' | 'transport' | 'achievement' | 'counselling';
  title: string;
  description?: string;
  timestamp: string;
  severity?: 'neutral' | 'info' | 'warning' | 'danger' | 'success';
  isRestricted?: boolean;
}

interface EarlyWarningItem {
  ruleId: string;
  ruleName: string;
  ruleType: string;
  triggered: boolean;
  currentValue: number;
  thresholdValue: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  triggerReason: string;
}

interface PortfolioItem {
  id: string;
  title: string;
  category: string;
  description?: string;
  fileUrl: string;
  teacherEndorsement?: string;
  createdAt: string;
}

export function Student360() {
  const [selectedStudentId, setSelectedStudentId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      return sp.get('studentId') || '';
    }
    return '';
  });

  const { data: studentsList } = useQuery({
    queryKey: ['students-quick-list'],
    queryFn: async () => {
      return api.get<{ items: Array<{ id: string; fullName: string; admissionNo: string }> }>('/api/students?limit=50');
    },
  });

  const activeStudentId = selectedStudentId || studentsList?.items?.[0]?.id || 'stu_1';
  const { data: session } = useSession();

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'timeline' | 'warnings' | 'portfolio' | 'health'>('timeline');

  const { data, isLoading, error } = useQuery({
    queryKey: ['student360', activeStudentId, categoryFilter],
    queryFn: async () => {
      return api.get<{
        student: StudentProfile;
        metrics: {
          attendanceRate: number;
          currentPercentage: number;
          totalConductPoints: number;
          totalAchievements: number;
          growth: {
            trendDirection: 'up' | 'down' | 'stable';
            percentageChange?: number;
            academicRating: string;
          };
        };
        warnings: EarlyWarningItem[];
        timeline: TimelineItem[];
        portfolios: PortfolioItem[];
        health: {
          profile?: Record<string, unknown>;
          infirmaryVisitsCount: number;
        };
        achievements: Array<Record<string, unknown>>;
      }>(`/api/student360/${activeStudentId}?category=${categoryFilter}`);
    },
  });

  const isCounsellorOrAdmin = ['super_admin', 'principal', 'vice_principal', 'counsellor'].includes(
    session?.user?.role || ''
  );

  if (isLoading) {
    return (
      <div className="p-12 text-center">
        <Spinner label="Loading Student 360 Profile & Longitudinal Timeline..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-8 bg-[#FEF8F8] border border-[#F2C0C3] rounded-sm text-xs font-mono text-[var(--oxblood)]">
        Failed to load Student 360 Profile: {String(error)}
      </div>
    );
  }

  const { student, metrics, warnings, timeline, portfolios } = data;

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-[var(--color-border)] pb-4 gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-serif text-2xl font-bold tracking-tight text-[var(--ink)]">
              {student.fullName}
            </h1>
            <Badge tone="brass">Class {student.className} - {student.sectionName}</Badge>
            {student.houseName && <Badge tone="neutral">{student.houseName}</Badge>}
            {isCounsellorOrAdmin && <Badge tone="forest">Counselling Access</Badge>}
          </div>
          <p className="text-xs text-[var(--muted)] font-mono mt-1">
            Adm No: {student.admissionNo} · Roll: {student.rollNo || '-'} · Guardian: {student.primaryGuardianName} ({student.guardianPhone})
          </p>
        </div>

        {/* Global Actions */}
        <div className="flex items-center gap-2">
          {studentsList?.items && studentsList.items.length > 0 && (
            <select
              value={activeStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="text-xs font-mono bg-[var(--paper)] border border-[var(--color-border)] rounded-sm px-2 py-1.5 text-[var(--ink)]"
            >
              {studentsList.items.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.admissionNo})
                </option>
              ))}
            </select>
          )}
          <a
            href={`/api/student360/${student.id}/dossier-pdf`}
            target="_blank"
            rel="noreferrer"
          >
            <Button variant="outline" size="sm" className="font-mono text-xs">
              <Download className="w-3.5 h-3.5 mr-1" /> Student Dossier PDF
            </Button>
          </a>
        </div>
      </div>

      {/* Early Warning Flags Banner (Transparent Rule-Based) */}
      {warnings.length > 0 && (
        <div className="bg-[#FEF8F8] border border-[#F2C0C3] p-4 rounded-sm space-y-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[var(--oxblood)]" />
            <h4 className="font-serif text-sm font-bold text-[var(--oxblood)]">
              Active Early-Warning Indicators ({warnings.length})
            </h4>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 font-mono text-xs text-[var(--ink)]">
            {warnings.map((w) => (
              <div
                key={w.ruleId}
                className="p-2.5 bg-white border border-[#F2C0C3] rounded-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--oxblood)]">{w.ruleName}</span>
                  <Badge tone={w.severity === 'critical' ? 'oxblood' : 'brass'}>
                    {w.severity.toUpperCase()}
                  </Badge>
                </div>
                <p className="text-[11px] text-[var(--muted)]">{w.triggerReason}</p>
                <div className="flex items-center justify-between text-[10px] text-[var(--muted)] pt-0.5">
                  <span>Current: {w.currentValue.toFixed(1)}</span>
                  <span>Threshold: {w.thresholdValue.toFixed(1)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-[var(--color-border)] p-3.5 rounded-sm">
          <span className="text-[10px] font-mono tracking-wider text-[var(--muted)] uppercase block">
            Attendance Rate
          </span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-mono text-xl font-bold tabular-nums text-[var(--ink)]">
              {metrics.attendanceRate}%
            </span>
            <Badge tone={metrics.attendanceRate >= 75 ? 'forest' : 'oxblood'}>
              {metrics.attendanceRate >= 75 ? 'COMPLIANT' : 'BELOW 75%'}
            </Badge>
          </div>
        </div>

        <div className="bg-white border border-[var(--color-border)] p-3.5 rounded-sm">
          <span className="text-[10px] font-mono tracking-wider text-[var(--muted)] uppercase block">
            Academic Performance
          </span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-mono text-xl font-bold tabular-nums text-[var(--ink)]">
              {metrics.currentPercentage}%
            </span>
            <span className="text-xs font-sans text-[var(--forest)] font-medium flex items-center">
              <TrendingUp className="w-3.5 h-3.5 mr-0.5" /> {metrics.growth.academicRating}
            </span>
          </div>
        </div>

        <div className="bg-white border border-[var(--color-border)] p-3.5 rounded-sm">
          <span className="text-[10px] font-mono tracking-wider text-[var(--muted)] uppercase block">
            Conduct Ledger Points
          </span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-mono text-xl font-bold tabular-nums text-[var(--forest)]">
              +{metrics.totalConductPoints}
            </span>
            <span className="text-xs text-[var(--muted)] font-mono">Net Merit</span>
          </div>
        </div>

        <div className="bg-white border border-[var(--color-border)] p-3.5 rounded-sm">
          <span className="text-[10px] font-mono tracking-wider text-[var(--muted)] uppercase block">
            Co-Curricular Honours
          </span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-mono text-xl font-bold tabular-nums text-[#A8771E]">
              {metrics.totalAchievements}
            </span>
            <span className="text-xs text-[var(--muted)] font-mono">Awards Recorded</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[var(--color-border)] gap-6 overflow-x-auto text-sm">
        <button
          onClick={() => setActiveTab('timeline')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'timeline'
              ? 'border-[var(--accent)] text-[var(--ink)] font-bold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Clock className="w-4 h-4" /> Longitudinal Timeline
        </button>

        <button
          onClick={() => setActiveTab('warnings')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'warnings'
              ? 'border-[var(--accent)] text-[var(--ink)] font-bold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <AlertTriangle className="w-4 h-4" /> Early Warning Engine ({warnings.length})
        </button>

        <button
          onClick={() => setActiveTab('portfolio')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'portfolio'
              ? 'border-[var(--accent)] text-[var(--ink)] font-bold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Award className="w-4 h-4" /> Student Portfolio ({portfolios.length})
        </button>
      </div>

      {/* =========================================================================
          TAB 1: TIMELINE OF EVERYTHING
         ========================================================================= */}
      {activeTab === 'timeline' && (
        <div className="space-y-4">
          {/* Category Filter Pills */}
          <div className="flex items-center gap-2 flex-wrap text-xs font-mono">
            <Filter className="w-3.5 h-3.5 text-[var(--muted)]" />
            {['all', 'attendance', 'exam', 'conduct', 'health', 'achievement'].map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 rounded-xs uppercase transition-colors ${
                  categoryFilter === cat
                    ? 'bg-[var(--ink)] text-white font-bold'
                    : 'bg-white border border-[var(--color-border)] text-[var(--muted)] hover:bg-[var(--paper)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Timeline Feed */}
          <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm divide-y divide-[var(--color-border)]">
            {timeline.length === 0 ? (
              <div className="p-8 text-center text-xs font-mono text-[var(--muted)]">
                No timeline records match the selected filter.
              </div>
            ) : (
              timeline.map((item) => (
                <div key={item.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-sans font-semibold text-xs text-[var(--ink)]">
                        {item.title}
                      </span>
                      <Badge
                        tone={
                          item.severity === 'success'
                            ? 'forest'
                            : item.severity === 'danger'
                            ? 'oxblood'
                            : item.severity === 'warning'
                            ? 'brass'
                            : 'neutral'
                        }
                      >
                        {item.category.toUpperCase()}
                      </Badge>
                      {item.isRestricted && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-[var(--oxblood)] font-mono">
                          <Lock className="w-3 h-3" /> RESTRICTED
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <p className="text-xs text-[var(--muted)] font-sans">{item.description}</p>
                    )}
                  </div>
                  <span className="text-[11px] font-mono text-[var(--muted)] shrink-0">
                    {item.timestamp.substring(0, 10)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: EARLY WARNINGS RULE AUDIT
         ========================================================================= */}
      {activeTab === 'warnings' && (
        <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-4">
          <div>
            <h3 className="font-serif text-base font-semibold text-[var(--ink)]">
              Rule-Based Early Warning Policy Matrix
            </h3>
            <p className="text-xs text-[var(--muted)]">
              Transparent school-configured rules evaluate attendance drops, academic dips, and missing coursework without opaque scoring.
            </p>
          </div>

          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-[var(--paper)] border-b border-[var(--color-border)] font-mono text-[var(--ink)]">
              <tr>
                <th className="py-2 px-3">Rule Name</th>
                <th className="py-2 px-3">Rule Type</th>
                <th className="py-2 px-3 text-right">Threshold</th>
                <th className="py-2 px-3 text-right">Current Value</th>
                <th className="py-2 px-3 text-center">Status</th>
                <th className="py-2 px-3">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)] font-mono">
              {warnings.map((w) => (
                <tr key={w.ruleId} className="hover:bg-[var(--paper)]">
                  <td className="py-2.5 px-3 font-sans font-bold text-[var(--ink)]">{w.ruleName}</td>
                  <td className="py-2.5 px-3 text-[var(--muted)]">{w.ruleType}</td>
                  <td className="py-2.5 px-3 text-right">{w.thresholdValue}</td>
                  <td className="py-2.5 px-3 text-right font-bold text-[var(--ink)]">{w.currentValue.toFixed(1)}</td>
                  <td className="py-2.5 px-3 text-center">
                    <Badge tone={w.triggered ? 'oxblood' : 'forest'}>
                      {w.triggered ? 'TRIGGERED' : 'CLEAR'}
                    </Badge>
                  </td>
                  <td className="py-2.5 px-3 text-[var(--muted)] font-sans">{w.triggerReason || 'Within normal parameters.'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* =========================================================================
          TAB 3: PORTFOLIO SHOWCASE
         ========================================================================= */}
      {activeTab === 'portfolio' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {portfolios.length === 0 ? (
              <div className="col-span-3 p-8 text-center bg-white border border-[var(--color-border)] text-xs font-mono text-[var(--muted)]">
                No portfolio projects or artwork recorded yet.
              </div>
            ) : (
              portfolios.map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-2 hover:shadow-xs transition-shadow"
                >
                  <div className="flex items-center justify-between">
                    <Badge tone="brass">{item.category.toUpperCase()}</Badge>
                    <span className="text-[10px] font-mono text-[var(--muted)]">{item.createdAt.substring(0, 10)}</span>
                  </div>
                  <h4 className="font-serif font-bold text-sm text-[var(--ink)]">{item.title}</h4>
                  {item.description && (
                    <p className="text-xs text-[var(--muted)] font-sans">{item.description}</p>
                  )}
                  {item.teacherEndorsement ? (
                    <div className="p-2 bg-[var(--paper)] border-l-2 border-[var(--forest)] text-[11px] font-sans text-[var(--ink)]">
                      <span className="font-bold block text-[10px] text-[var(--forest)]">TEACHER ENDORSEMENT:</span>
                      "{item.teacherEndorsement}"
                    </div>
                  ) : (
                    <span className="text-[10px] font-mono text-[var(--muted)]">Awaiting teacher review</span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
