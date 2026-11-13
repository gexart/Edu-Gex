import { useState, useEffect, type ReactNode } from 'react';
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  BookOpen,
  UserCheck,
  Award,
  History,
  Settings,
  Palette,
  Search,
  LogOut,
  Menu,
  X,
  Building2,
  Calendar,
  AlertTriangle,
  RotateCcw,
  CalendarCheck,
  Clock,
  MessageSquare,
  BookMarked,
  ShieldAlert,
  CreditCard,
  Scale,
  Banknote,
  Bus,
  Package,
  FileSpreadsheet,
  HeartPulse,
  ShieldCheck,
  Navigation,
  Compass,
  CheckSquare,
  Wrench,
  Globe,
  Grid,
  Coffee,
  GitPullRequest,
  Key,
} from 'lucide-react';
import { Button, Badge, Modal, Input, Spinner } from '@edugex/ui';
import { useSession, useLogout, useRevertImpersonation } from '../lib/session';
import { api } from '../lib/api';

interface NavSection {
  title: string;
  items: {
    label: string;
    to: string;
    icon: ReactNode;
    roles?: string[];
  }[];
}

const NAVIGATION_SECTIONS: NavSection[] = [
  {
    title: 'OVERVIEW',
    items: [
      { label: 'Dashboard', to: '/', icon: <LayoutDashboard className="w-4 h-4" strokeWidth={1.5} /> },
    ],
  },
  {
    title: 'DAILY OPERATIONS',
    items: [
      {
        label: 'Attendance Register',
        to: '/attendance',
        icon: <CalendarCheck className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'coordinator', 'teacher', 'office_staff', 'parent', 'student'],
      },
      {
        label: 'Timetable & Bells',
        to: '/timetable',
        icon: <Clock className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'coordinator', 'teacher', 'office_staff', 'parent', 'student'],
      },
    ],
  },
  {
    title: 'STUDENT & PARENT 360',
    items: [
      {
        label: 'Student 360 Dossier',
        to: '/student-360',
        icon: <Compass className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'coordinator', 'teacher', 'counsellor', 'office_staff'],
      },
      {
        label: 'Parent & Family Portal',
        to: '/parent',
        icon: <Users className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'parent', 'student'],
      },
      {
        label: 'Live Bus Tracking',
        to: '/transport/live',
        icon: <Navigation className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'office_staff', 'driver', 'parent', 'student'],
      },
      {
        label: 'Campus Safety & Gate',
        to: '/safety',
        icon: <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'security_guard', 'office_staff'],
      },
      {
        label: 'Health & Infirmary',
        to: '/health',
        icon: <HeartPulse className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'nurse', 'doctor', 'teacher', 'office_staff'],
      },
    ],
  },
  {
    title: 'ACADEMICS & EXAMS',
    items: [
      {
        label: 'Classes & Sections',
        to: '/academics',
        icon: <BookOpen className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'coordinator', 'teacher', 'office_staff'],
      },
      {
        label: 'Student Master',
        to: '/students',
        icon: <GraduationCap className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'coordinator', 'teacher', 'office_staff'],
      },
      {
        label: 'Staff Directory',
        to: '/staff',
        icon: <Users className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'coordinator', 'office_staff'],
      },
      {
        label: 'Exams & Assessment',
        to: '/exams',
        icon: <Award className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'coordinator', 'teacher', 'parent', 'student'],
      },
      {
        label: 'Result Broadsheet & Print',
        to: '/results',
        icon: <FileSpreadsheet className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'coordinator', 'teacher', 'office_staff', 'parent', 'student'],
      },
      {
        label: 'Teacher Workspace',
        to: '/teacher/workspace',
        icon: <BookOpen className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'coordinator', 'teacher'],
      },
      {
        label: 'LMS Courses & Studio',
        to: '/lms/courses',
        icon: <BookOpen className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'coordinator', 'teacher', 'student'],
      },
      {
        label: 'CBT Exam Hall & Grading',
        to: '/cbt/grading',
        icon: <Award className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'coordinator', 'teacher'],
      },
      {
        label: 'Teaching & Syllabus',
        to: '/teaching',
        icon: <BookOpen className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'coordinator', 'teacher', 'student'],
      },
      {
        label: 'Auto Timetable Solver',
        to: '/timetable/advanced',
        icon: <Clock className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'coordinator', 'teacher'],
      },
      {
        label: 'Exam Logistics & Seating',
        to: '/exams/logistics',
        icon: <Grid className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'coordinator', 'teacher'],
      },
    ],
  },
  {
    title: 'COLLABORATION & COMMUNITY',
    items: [
      {
        label: 'Notice Board & Comms',
        to: '/communication',
        icon: <MessageSquare className="w-4 h-4" strokeWidth={1.5} />,
      },
      {
        label: 'Library Catalog',
        to: '/library',
        icon: <BookMarked className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'librarian', 'teacher', 'student'],
      },
      {
        label: 'Conduct & Wellbeing',
        to: '/conduct',
        icon: <ShieldAlert className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'coordinator', 'teacher', 'parent'],
      },
      {
        label: 'Public Website CMS',
        to: '/cms/website',
        icon: <Globe className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'office_staff'],
      },
    ],
  },
  {
    title: 'ADMISSIONS & ENROLLMENT',
    items: [
      {
        label: 'Enquiry CRM & Pipeline',
        to: '/admissions/crm',
        icon: <Users className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'office_staff'],
      },
      {
        label: 'Online Admission Portal',
        to: '/admissions/portal',
        icon: <UserCheck className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'office_staff', 'parent'],
      },
      {
        label: 'Admissions Pipeline',
        to: '/admissions',
        icon: <UserCheck className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'office_staff'],
      },
      {
        label: 'Promotion & Transfers',
        to: '/promotions',
        icon: <Award className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'office_staff'],
      },
      {
        label: 'Bulk Import & Export',
        to: '/import',
        icon: <Building2 className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'office_staff'],
      },
    ],
  },
  {
    title: 'FINANCIALS & ACCOUNTS',
    items: [
      {
        label: 'Fee Desk & Dues',
        to: '/fees',
        icon: <CreditCard className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'accounts_officer', 'office_staff'],
      },
      {
        label: 'Accounts & Ledger',
        to: '/accounts',
        icon: <Scale className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'accounts_officer'],
      },
      {
        label: 'Treasury & Bank Match',
        to: '/accounts/depth',
        icon: <Scale className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'accounts_officer'],
      },
      {
        label: 'Staff Payroll',
        to: '/payroll',
        icon: <Banknote className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'accounts_officer'],
      },
    ],
  },
  {
    title: 'FACILITIES & INVENTORY',
    items: [
      {
        label: 'Staff HR & Maintenance',
        to: '/hr/lifecycle',
        icon: <Wrench className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'office_staff'],
      },
      {
        label: 'Transport & Hostel',
        to: '/facilities',
        icon: <Bus className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'office_staff', 'accounts_officer'],
      },
      {
        label: 'Inventory & Assets',
        to: '/inventory',
        icon: <Package className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'office_staff', 'accounts_officer'],
      },
      {
        label: 'Library Accession & Canteen',
        to: '/campus/library-canteen',
        icon: <Coffee className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'office_staff', 'librarian'],
      },
    ],
  },
  {
    title: 'INSTITUTIONAL RECORDS',
    items: [
      {
        label: 'Certificates & TC',
        to: '/certificates',
        icon: <Award className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['super_admin', 'principal', 'vice_principal', 'office_staff'],
      },
      {
        label: 'Audit Trail Journal',
        to: '/audit-logs',
        icon: <History className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['principal', 'super_admin'],
      },
    ],
  },
  {
    title: 'GOVERNANCE & SYSTEM',
    items: [
      {
        label: 'Workflows & Automation',
        to: '/system/workflows',
        icon: <GitPullRequest className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['principal', 'super_admin', 'office_staff', 'accounts_officer'],
      },
      {
        label: 'Integrations & Telecom DLT',
        to: '/system/integrations',
        icon: <Key className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['principal', 'super_admin'],
      },
      {
        label: 'DPDP Privacy & Compliance',
        to: '/compliance/dpdp',
        icon: <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['principal', 'super_admin', 'office_staff'],
      },
      {
        label: 'Executive Governance & Presets',
        to: '/management/compliance',
        icon: <CheckSquare className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['principal', 'super_admin'],
      },
      {
        label: 'School Settings',
        to: '/settings',
        icon: <Settings className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['principal', 'super_admin'],
      },
      {
        label: 'Design System',
        to: '/design',
        icon: <Palette className="w-4 h-4" strokeWidth={1.5} />,
        roles: ['principal', 'super_admin'],
      },
    ],
  },
];

export function AppShell() {
  const navigate = useNavigate();
  const currentPath = useRouterState({ select: (s) => s.location.pathname });
  const { data: sessionData, isLoading } = useSession();
  const logoutMutation = useLogout();
  const revertMutation = useRevertImpersonation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<{
    students: { id: string; title: string; subtitle: string; path: string }[];
    staff: { id: string; title: string; subtitle: string; path: string }[];
    navigation: { title: string; path: string }[];
  }>({ students: [], staff: [], navigation: [] });
  const [searching, setSearching] = useState(false);

  // Global Ctrl+K / Cmd+K listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Real-time search query
  useEffect(() => {
    if (!searchOpen || searchQuery.length < 2) {
      setSearchResults({ students: [], staff: [], navigation: [] });
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.get<typeof searchResults>(`/api/search?q=${encodeURIComponent(searchQuery)}`);
        setSearchResults(res);
      } catch (err) {
        console.error('Search failed', err);
      } finally {
        setSearching(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [searchQuery, searchOpen]);

  const user = sessionData?.user;
  const school = sessionData?.school;

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--paper)]">
        <Spinner label="Loading institutional session..." />
      </div>
    );
  }

  if (!user) {
    navigate({ to: '/login' });
    return null;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--paper)] text-[var(--ink)]">
      {/* Impersonation Banner if Active */}
      {user.impersonatedBy && (
        <div className="bg-[var(--brass)] text-white px-4 py-2 text-xs font-mono flex items-center justify-between shadow-sm z-50">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-white" />
            <span>
              <strong>IMPERSONATION ACTIVE:</strong> Logged in as <u>{user.email}</u> ({user.role}) by Super Admin{' '}
              <u>{user.impersonatedBy.email}</u>. All actions are audited.
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => revertMutation.mutate()}
            loading={revertMutation.isPending}
            className="h-7 text-xs bg-white text-[var(--ink)] border-none"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1" />
            Revert to Super Admin
          </Button>
        </div>
      )}

      {/* Top Ledger Bar */}
      <header className="h-14 bg-[var(--surface)] border-b border-[var(--hairline)] px-4 md:px-6 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-4">
          <button
            type="button"
            className="md:hidden p-1.5 text-[var(--muted-ink)] hover:text-[var(--ink)]"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-[var(--radius-sm)] border border-[var(--hairline)] flex items-center justify-center bg-[var(--paper)] text-[var(--brass)] font-serif font-bold text-sm">
              THA
            </div>
            <div>
              <span className="font-serif font-medium text-sm block leading-tight text-[var(--ink)]">
                {school?.name ?? 'The Heritage Academy'}
              </span>
              <span className="text-[10px] font-mono tracking-wider text-[var(--muted-ink)] uppercase">
                {school?.board ?? 'CBSE'} • AFF NO. {school?.affiliationNumber ?? '2130042'}
              </span>
            </div>
          </div>
        </div>

        {/* Global Search and Session Controls */}
        <div className="flex items-center gap-3">
          {/* Quick Search Button */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-[var(--radius-sm)] border border-[var(--hairline)] bg-[var(--paper)]/50 text-xs text-[var(--muted-ink)] hover:bg-[var(--paper)] transition-colors w-64 justify-between"
          >
            <span className="flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-[var(--muted-ink)]" />
              <span>Search students, staff…</span>
            </span>
            <kbd className="font-mono text-[10px] bg-[var(--surface)] px-1.5 py-0.5 rounded border border-[var(--hairline)]">
              ⌘K
            </kbd>
          </button>

          {/* Academic Year Badge */}
          <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--hairline)] bg-[var(--paper)] text-xs font-mono text-[var(--muted-ink)]">
            <Calendar className="w-3.5 h-3.5 text-[var(--brass)]" />
            <span>2025-2026</span>
          </div>

          {/* User Profile Pill */}
          <div className="flex items-center gap-2 pl-3 border-l border-[var(--hairline)]">
            <div className="text-right hidden sm:block">
              <span className="text-xs font-medium block leading-tight text-[var(--ink)]">{user.name}</span>
              <span className="text-[10px] font-mono uppercase text-[var(--brass)]">{user.role.replace('_', ' ')}</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => logoutMutation.mutate()}
              loading={logoutMutation.isPending}
              className="text-[var(--muted-ink)] hover:text-[var(--oxblood)]"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Workspace Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar */}
        <aside
          className={`w-64 bg-[var(--surface)] border-r border-[var(--hairline)] flex-shrink-0 flex flex-col justify-between overflow-y-auto transition-transform md:translate-x-0 ${
            mobileMenuOpen ? 'fixed inset-y-14 left-0 z-30 shadow-lg translate-x-0' : 'hidden md:flex'
          }`}
        >
          <div className="py-4">
            {NAVIGATION_SECTIONS.map((sec) => {
              const visibleItems = sec.items.filter((item) => {
                if (!item.roles) return true;
                return item.roles.includes(user.role);
              });

              if (visibleItems.length === 0) return null;

              return (
                <div key={sec.title} className="mb-5 px-3">
                  <div className="px-3 pb-1 text-[10px] font-mono font-semibold tracking-wider text-[var(--muted-ink)] uppercase">
                    {sec.title}
                  </div>
                  <nav className="space-y-0.5">
                    {visibleItems.map((item) => {
                      const isActive = currentPath === item.to || (item.to !== '/' && currentPath.startsWith(item.to));
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setMobileMenuOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-sm)] text-xs font-medium transition-colors ${
                            isActive
                              ? 'bg-[var(--paper)] text-[var(--ink)] font-semibold border-l-2 border-[var(--brass)]'
                              : 'text-[var(--muted-ink)] hover:text-[var(--ink)] hover:bg-[var(--paper)]/50'
                          }`}
                        >
                          <span className={isActive ? 'text-[var(--brass)]' : 'text-[var(--muted-ink)]'}>
                            {item.icon}
                          </span>
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </nav>
                </div>
              );
            })}
          </div>

          {/* Footer System Info */}
          <div className="p-4 border-t border-[var(--hairline)] text-[11px] font-mono text-[var(--muted-ink)] flex items-center justify-between">
            <span>EDUGEX v2.0</span>
            <Badge tone="forest">PHASE 2 LIVE</Badge>
          </div>
        </aside>

        {/* Primary Page Canvas */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <Outlet />
        </main>
      </div>

      {/* Global Command / Search Palette Modal */}
      <Modal open={searchOpen} onOpenChange={setSearchOpen} title="Global Institutional Search">
        <div className="space-y-4">
          <Input
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by student name, admission no, staff code, or page…"
            prefixNode={<Search className="w-4 h-4 text-[var(--muted-ink)]" />}
            className="text-base"
          />

          {searching && (
            <div className="py-4 text-center">
              <Spinner label="Searching directory…" />
            </div>
          )}

          {!searching && searchQuery.length >= 2 && (
            <div className="max-h-80 overflow-y-auto divide-y divide-[var(--hairline)] text-xs">
              {searchResults.students.length > 0 && (
                <div className="py-2">
                  <span className="font-mono text-[10px] uppercase text-[var(--muted-ink)] block px-2 mb-1 font-semibold">
                    Students ({searchResults.students.length})
                  </span>
                  {searchResults.students.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate({ to: s.path as '/' });
                      }}
                      className="w-full text-left p-2 rounded hover:bg-[var(--paper)] flex items-center justify-between"
                    >
                      <span className="font-medium text-[var(--ink)]">{s.title}</span>
                      <span className="font-mono text-[11px] text-[var(--muted-ink)]">{s.subtitle}</span>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.staff.length > 0 && (
                <div className="py-2">
                  <span className="font-mono text-[10px] uppercase text-[var(--muted-ink)] block px-2 mb-1 font-semibold">
                    Staff ({searchResults.staff.length})
                  </span>
                  {searchResults.staff.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate({ to: st.path as '/' });
                      }}
                      className="w-full text-left p-2 rounded hover:bg-[var(--paper)] flex items-center justify-between"
                    >
                      <span className="font-medium text-[var(--ink)]">{st.title}</span>
                      <span className="font-mono text-[11px] text-[var(--muted-ink)]">{st.subtitle}</span>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.navigation.length > 0 && (
                <div className="py-2">
                  <span className="font-mono text-[10px] uppercase text-[var(--muted-ink)] block px-2 mb-1 font-semibold">
                    Navigation
                  </span>
                  {searchResults.navigation.map((nav) => (
                    <button
                      key={nav.path}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate({ to: nav.path as '/' });
                      }}
                      className="w-full text-left p-2 rounded hover:bg-[var(--paper)] flex items-center justify-between"
                    >
                      <span className="font-medium text-[var(--ink)]">{nav.title}</span>
                      <span className="font-mono text-[11px] text-[var(--brass)]">{nav.path}</span>
                    </button>
                  ))}
                </div>
              )}

              {searchResults.students.length === 0 &&
                searchResults.staff.length === 0 &&
                searchResults.navigation.length === 0 && (
                  <div className="py-6 text-center text-[var(--muted-ink)]">
                    No records found matching "{searchQuery}".
                  </div>
                )}
            </div>
          )}

          {searchQuery.length < 2 && (
            <div className="text-xs text-[var(--muted-ink)] py-2">
              Type at least 2 characters to search across Students, Staff, Guardians, and System modules.
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
