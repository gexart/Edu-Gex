import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Save,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Input,
  Select,
  Badge,
  Field,
  FormSection,
  Spinner,
} from '@edugex/ui';
import { api } from '../lib/api';

interface SchoolProfileData {
  id: string;
  name: string;
  code: string;
  affiliationNumber: string;
  board: string;
  phone?: string;
  email?: string;
  website?: string;
  admissionNoPattern?: string;
  admissionNoPrefix?: string;
  letterhead?: {
    headerTitle?: string;
    headerSubtitle?: string;
    addressLine1?: string;
    addressLine2?: string;
    contactInfo?: string;
    signatoryTitle?: string;
  };
  address?: {
    line1?: string;
    city?: string;
    state?: string;
    pincode?: string;
    country?: string;
  };
  letterheadJson?: string;
  addressJson?: string;
}

interface AcademicYearSettingItem {
  id: string;
  name: string;
  code: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

interface HouseSettingItem {
  id: string;
  name: string;
  color: string;
  motto?: string;
}

interface GradeRuleItem {
  grade: string;
  minMarks: number;
  maxMarks: number;
  gradePoint: number;
  remark: string;
}

interface GradingSchemeItem {
  id: string;
  name: string;
  type: string;
  grades?: GradeRuleItem[];
}

export function Settings() {
  const qc = useQueryClient();

  const [activeTab, setActiveTab] = useState<'profile' | 'letterhead' | 'years' | 'houses' | 'grading'>('profile');

  // School profile query
  const { data: school, isLoading: profileLoading } = useQuery({
    queryKey: ['school', 'profile'],
    queryFn: () => api.get<SchoolProfileData>('/api/school/profile'),
  });

  // Academic years query
  const { data: years } = useQuery({
    queryKey: ['school', 'academic-years'],
    queryFn: () => api.get<AcademicYearSettingItem[]>('/api/school/academic-years'),
  });

  // Houses query
  const { data: housesList } = useQuery({
    queryKey: ['school', 'houses'],
    queryFn: () => api.get<HouseSettingItem[]>('/api/school/houses'),
  });

  // Grading schemes query
  const { data: schemes } = useQuery({
    queryKey: ['school', 'grading-schemes'],
    queryFn: () => api.get<GradingSchemeItem[]>('/api/school/grading-schemes'),
  });

  // Form states for profile
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [affiliationNo, setAffiliationNo] = useState('');
  const [board, setBoard] = useState('CBSE');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');

  // Form states for letterhead
  const [headerTitle, setHeaderTitle] = useState('');
  const [headerSubtitle, setHeaderSubtitle] = useState('');
  const [signatoryTitle, setSignatoryTitle] = useState('');

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  // Sync state when profile loads
  useState(() => {
    if (school) {
      setName(school.name ?? '');
      setCode(school.code ?? '');
      setAffiliationNo(school.affiliationNumber ?? '');
      setBoard(school.board ?? 'CBSE');
      setPhone(school.phone ?? '');
      setEmail(school.email ?? '');
      setAddressLine(school.address?.line1 ?? '');
      setCity(school.address?.city ?? '');
      setPincode(school.address?.pincode ?? '');
      setHeaderTitle(school.letterhead?.headerTitle ?? '');
      setHeaderSubtitle(school.letterhead?.headerSubtitle ?? '');
      setSignatoryTitle(school.letterhead?.signatoryTitle ?? '');
    }
  });

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!school) return;
    setSaving(true);
    setSavedSuccess(false);

    try {
      await api.put('/api/school/profile', {
        name: name || school.name,
        code: code || school.code,
        affiliationNumber: affiliationNo || school.affiliationNumber,
        board: board || school.board,
        phone: phone || school.phone,
        email: email || school.email,
        address: {
          line1: addressLine || school.address?.line1 || '',
          city: city || school.address?.city || '',
          state: 'Delhi',
          pincode: pincode || school.address?.pincode || '',
          country: 'India',
        },
        admissionNoPattern: school.admissionNoPattern,
        admissionNoPrefix: school.admissionNoPrefix,
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        letterhead: {
          headerTitle: headerTitle || school.letterhead?.headerTitle || '',
          headerSubtitle: headerSubtitle || school.letterhead?.headerSubtitle || '',
          addressLine1: school.letterhead?.addressLine1 || '',
          addressLine2: school.letterhead?.addressLine2 || '',
          contactInfo: school.letterhead?.contactInfo || '',
          signatoryTitle: signatoryTitle || school.letterhead?.signatoryTitle || '',
        },
      });

      setSavedSuccess(true);
      await qc.invalidateQueries({ queryKey: ['school', 'profile'] });
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  if (profileLoading) {
    return (
      <div className="py-20 flex justify-center">
        <Spinner label="Loading school configuration settings…" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Institutional Setup & Standards Wizard"
        description="Configure institutional board affiliation, letterhead parameters, academic sessions, houses, and CBSE grading scales."
      />

      {/* Tabs */}
      <div className="border-b border-[var(--hairline)] flex gap-4 text-xs font-mono uppercase tracking-wider">
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`pb-2.5 font-medium transition-colors border-b-2 ${
            activeTab === 'profile'
              ? 'border-[var(--brass)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          School Profile
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('letterhead')}
          className={`pb-2.5 font-medium transition-colors border-b-2 ${
            activeTab === 'letterhead'
              ? 'border-[var(--brass)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          Letterhead & Certificates
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('years')}
          className={`pb-2.5 font-medium transition-colors border-b-2 ${
            activeTab === 'years'
              ? 'border-[var(--brass)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          Academic Sessions ({years?.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('houses')}
          className={`pb-2.5 font-medium transition-colors border-b-2 ${
            activeTab === 'houses'
              ? 'border-[var(--brass)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          Houses & Crests ({housesList?.length ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('grading')}
          className={`pb-2.5 font-medium transition-colors border-b-2 ${
            activeTab === 'grading'
              ? 'border-[var(--brass)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          Grading Scheme Templates
        </button>
      </div>

      {savedSuccess && (
        <div className="p-3 bg-[var(--forest-soft)] border border-[var(--forest)]/40 rounded text-xs text-[var(--forest)] flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-[var(--forest)]" />
          <span>Institutional configuration successfully updated in Cloudflare D1.</span>
        </div>
      )}

      {/* Tab 1: Profile */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-6 space-y-6">
          <FormSection title="Institution Identity & Board Affiliation" description="Official legal details as recorded with the education board.">
            <Field id="sch-name" label="School Full Legal Name" required>
              <Input id="sch-name" defaultValue={school?.name} onChange={(e) => setName(e.target.value)} required />
            </Field>
            <Field id="sch-code" label="School Code" required>
              <Input id="sch-code" defaultValue={school?.code} onChange={(e) => setCode(e.target.value)} required />
            </Field>
            <Field id="sch-aff" label="Board Affiliation Number" required>
              <Input id="sch-aff" defaultValue={school?.affiliationNumber} onChange={(e) => setAffiliationNo(e.target.value)} required />
            </Field>
            <Field id="sch-board" label="Education Board" required>
              <Select id="sch-board" defaultValue={school?.board} onChange={(e) => setBoard(e.target.value)}>
                <option value="CBSE">CBSE (Central Board of Secondary Education)</option>
                <option value="ICSE">ICSE / CISCE</option>
                <option value="STATE_BOARD">State Board</option>
                <option value="IB">International Baccalaureate (IB)</option>
              </Select>
            </Field>
          </FormSection>

          <FormSection title="Institutional Communication & Address" description="Official address and contact numbers for parent communications.">
            <Field id="sch-email" label="Administrative Contact Email" required>
              <Input id="sch-email" defaultValue={school?.email} onChange={(e) => setEmail(e.target.value)} required />
            </Field>
            <Field id="sch-phone" label="Principal Contact Phone" required>
              <Input id="sch-phone" defaultValue={school?.phone} onChange={(e) => setPhone(e.target.value)} required />
            </Field>
            <Field id="sch-addr" label="Street / Institutional Area Line" required>
              <Input id="sch-addr" defaultValue={school?.address?.line1} onChange={(e) => setAddressLine(e.target.value)} required />
            </Field>
            <Field id="sch-pin" label="PIN Code (6 digits)" required>
              <Input id="sch-pin" defaultValue={school?.address?.pincode} onChange={(e) => setPincode(e.target.value)} required />
            </Field>
          </FormSection>

          <div className="flex justify-end pt-4 border-t border-[var(--hairline)]">
            <Button variant="primary" type="submit" loading={saving}>
              <Save className="w-4 h-4 mr-1.5" />
              Save Configuration
            </Button>
          </div>
        </form>
      )}

      {/* Tab 2: Letterhead */}
      {activeTab === 'letterhead' && (
        <form onSubmit={handleSaveProfile} className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-6 space-y-6">
          <FormSection title="Letterhead Masthead Parameters" description="Custom header details rendered on Transfer Certificates and Bonafide documents.">
            <Field id="lh-title" label="Masthead Primary Title" required>
              <Input id="lh-title" defaultValue={school?.letterhead?.headerTitle} onChange={(e) => setHeaderTitle(e.target.value)} required />
            </Field>
            <Field id="lh-sub" label="Masthead Subtitle (Affiliation & Codes)" required>
              <Input id="lh-sub" defaultValue={school?.letterhead?.headerSubtitle} onChange={(e) => setHeaderSubtitle(e.target.value)} required />
            </Field>
            <Field id="lh-sig" label="Signatory Title Label" required>
              <Input id="lh-sig" defaultValue={school?.letterhead?.signatoryTitle} onChange={(e) => setSignatoryTitle(e.target.value)} required />
            </Field>
          </FormSection>

          <div className="flex justify-end pt-4 border-t border-[var(--hairline)]">
            <Button variant="primary" type="submit" loading={saving}>
              <Save className="w-4 h-4 mr-1.5" />
              Save Letterhead Setup
            </Button>
          </div>
        </form>
      )}

      {/* Tab 3: Academic Sessions */}
      {activeTab === 'years' && (
        <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--hairline)] bg-[var(--paper)]/50 font-mono text-[11px] text-[var(--muted-ink)] uppercase">
                <th className="p-3">Academic Session</th>
                <th className="p-3">Start Date (April)</th>
                <th className="p-3">End Date (March)</th>
                <th className="p-3">Current Active Session</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--hairline)]">
              {years?.map((y) => (
                <tr key={y.id} className="hover:bg-[var(--paper)]/40 transition-colors">
                  <td className="p-3 font-medium text-[var(--ink)] font-serif text-sm">{y.name}</td>
                  <td className="p-3 font-mono text-[var(--muted-ink)]">{y.startDate}</td>
                  <td className="p-3 font-mono text-[var(--muted-ink)]">{y.endDate}</td>
                  <td className="p-3">
                    <Badge tone={y.isCurrent ? 'forest' : 'neutral'}>
                      {y.isCurrent ? 'Current Session' : 'Archived / Upcoming'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 4: Houses */}
      {activeTab === 'houses' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {housesList?.map((h) => (
            <div key={h.id} className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="w-4 h-4 rounded-full border border-[var(--hairline)]" style={{ backgroundColor: h.color }} />
                <h4 className="font-serif font-medium text-base text-[var(--ink)]">{h.name}</h4>
              </div>
              <div className="text-xs font-mono text-[var(--muted-ink)] mb-2">HEX: {h.color}</div>
              <p className="text-xs text-[var(--muted-ink)] italic">"{h.motto ?? 'Truth and Valour'}"</p>
            </div>
          ))}
        </div>
      )}

      {/* Tab 5: Grading Schemes */}
      {activeTab === 'grading' && (
        <div className="space-y-4">
          {schemes?.map((sch: GradingSchemeItem) => (
            <div key={sch.id} className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5">
              <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-3 mb-4">
                <div>
                  <h4 className="font-serif text-base font-medium text-[var(--ink)]">{sch.name}</h4>
                  <span className="text-[10px] font-mono uppercase text-[var(--brass)]">{sch.type}</span>
                </div>
                <Badge tone="forest">CBSE Benchmark</Badge>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--hairline)] bg-[var(--paper)]/50 font-mono text-[11px] text-[var(--muted-ink)] uppercase">
                      <th className="p-2.5">Grade</th>
                      <th className="p-2.5">Marks Range</th>
                      <th className="p-2.5">Grade Point (10 Scale)</th>
                      <th className="p-2.5">CBSE Qualitative Remark</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--hairline)] font-mono">
                    {sch.grades?.map((g: GradeRuleItem) => (
                      <tr key={g.grade} className="hover:bg-[var(--paper)]/40 transition-colors">
                        <td className="p-2.5 font-bold text-[var(--ink)]">{g.grade}</td>
                        <td className="p-2.5 tabular-nums">
                          {g.minMarks} - {g.maxMarks}%
                        </td>
                        <td className="p-2.5 tabular-nums">{g.gradePoint.toFixed(1)}</td>
                        <td className="p-2.5 font-sans text-[var(--muted-ink)]">{g.remark}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

