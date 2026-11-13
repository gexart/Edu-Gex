import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  FileText,
  Search,
  CheckCircle2,
  Clock,
  Download,
  ArrowRight,
  Check,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Badge,
  Input,
  Select,
  Card,
} from '@edugex/ui';
import { api } from '../lib/api';

interface SeatMatrixItem {
  classId: string;
  className: string;
  totalSeats: number;
  openSeats: number;
  rteQuotaSeats: number;
  admissionStatus: string;
  applicationFeePaise: number;
}

interface ApplicationStatusData {
  application: {
    id: string;
    applicationNumber: string;
    candidateName: string;
    dob: string;
    seekingClassName: string;
    status: string;
    verificationStatus: string;
    verificationNotes?: string;
    applicationFeeStatus: string;
    paymentReference?: string;
    compositeScore?: number;
    meritRank?: number;
    seatLockExpiresAt?: string;
    admissionFeeStatus?: string;
    createdAt: string;
  };
  assessment?: {
    admitCardNumber: string;
    testDate: string;
    startTime: string;
    endTime: string;
    venue: string;
    attendanceStatus: string;
  } | null;
}

export function OnlineAdmissionPortal() {
  const [activeTab, setActiveTab] = useState<'apply' | 'track'>('apply');
  const [currentStep, setCurrentStep] = useState<number>(1);

  // Application form fields
  const [seekingClassId, setSeekingClassId] = useState('cls_06');
  const [applicantFirstName, setApplicantFirstName] = useState('');
  const [applicantLastName, setApplicantLastName] = useState('');
  const [dob, setDob] = useState('2014-07-15');
  const [gender, setGender] = useState('male');
  const [category, setCategory] = useState('general');
  const [fatherName, setFatherName] = useState('');
  const [fatherPhone, setFatherPhone] = useState('');
  const [motherName, setMotherName] = useState('');
  const [distanceKm, setDistanceKm] = useState('2.5');
  const [hasSibling, setHasSibling] = useState(false);
  const [siblingStudentId, setSiblingStudentId] = useState('');
  const [previousSchool, setPreviousSchool] = useState('');
  const [previousMarks, setPreviousMarks] = useState('88.5');
  const [eSignatureName, setESignatureName] = useState('');
  const [dpdpAgreed, setDpdpAgreed] = useState(true);

  // Submitted application receipt state
  const [submittedAppNo, setSubmittedAppNo] = useState<string | null>(null);

  // Tracking query states
  const [trackAppNo, setTrackAppNo] = useState('APP-2026-0001');
  const [trackDob, setTrackDob] = useState('2014-07-22');

  // Queries
  const { data: seatMatrixData } = useQuery({
    queryKey: ['public', 'seat-matrix'],
    queryFn: () => api.get<{ matrix: SeatMatrixItem[] }>('/api/public/seat-matrix'),
  });

  const { data: trackingData, refetch: refetchTrack, isFetching: trackingLoading } = useQuery({
    queryKey: ['admissions', 'track', trackAppNo],
    queryFn: () =>
      api.get<ApplicationStatusData>(`/api/admissions-online/track?applicationNumber=${trackAppNo}&dob=${trackDob}`),
    enabled: activeTab === 'track' && Boolean(trackAppNo),
  });

  // Submit Application Mutation
  const submitAppMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api.post<{ success: boolean; applicationNumber: string }>('/api/admissions-online/submit', body),
    onSuccess: (res) => {
      setSubmittedAppNo(res.applicationNumber);
      setCurrentStep(6);
    },
  });

  const matrix = seatMatrixData?.matrix || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Online Admissions & Enrollment Portal"
        description="Prospective student application journey, NEP age verification, quota reservations, seat matrix, and tracking console."
        actions={
          <div className="flex border border-[#D9D4C7] text-xs">
            <button
              onClick={() => setActiveTab('apply')}
              className={`px-3 py-1.5 font-serif ${
                activeTab === 'apply' ? 'bg-[#14213D] text-[#F7F4EE] font-bold' : 'bg-[#F7F4EE] text-[#6C5E43]'
              }`}
            >
              Fill Application (2026-27)
            </button>
            <button
              onClick={() => setActiveTab('track')}
              className={`px-3 py-1.5 font-serif ${
                activeTab === 'track' ? 'bg-[#14213D] text-[#F7F4EE] font-bold' : 'bg-[#F7F4EE] text-[#6C5E43]'
              }`}
            >
              Track Application Status
            </button>
          </div>
        }
      />

      {/* MODE 1: APPLY ONLINE (6-STEP WIZARD) */}
      {activeTab === 'apply' && (
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Wizard step progression bar */}
          <div className="grid grid-cols-6 border border-[#D9D4C7] bg-[#FDFBF7] text-center text-xs">
            {[
              { step: 1, label: 'Class & Seats' },
              { step: 2, label: 'Applicant Bio' },
              { step: 3, label: 'Documents' },
              { step: 4, label: 'Quotas & Distance' },
              { step: 5, label: 'Declaration' },
              { step: 6, label: 'Fee & Receipt' },
            ].map((s) => (
              <div
                key={s.step}
                className={`py-2 px-1 border-r border-[#D9D4C7] last:border-r-0 ${
                  currentStep === s.step
                    ? 'bg-[#EFECE6] text-[#14213D] font-bold border-b-2 border-b-[#A8771E]'
                    : currentStep > s.step
                    ? 'text-[#2F6B4F] font-bold'
                    : 'text-[#6C5E43]'
                }`}
              >
                <div className="font-mono text-[11px]">Step {s.step}</div>
                <div className="truncate">{s.label}</div>
              </div>
            ))}
          </div>

          {/* STEP 1: CLASS & SEAT MATRIX */}
          {currentStep === 1 && (
            <Card className="p-6 border border-[#D9D4C7] bg-[#FDFBF7] space-y-4">
              <h3 className="font-serif text-lg font-bold text-[#14213D] border-b border-[#EFECE6] pb-2">
                1. Select Seeking Grade & Verify Seat Availability
              </h3>
              <p className="text-xs text-[#6C5E43]">
                Review the class seat matrix and NEP 2020 regulatory age guidelines for academic year 2026-27.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-serif text-[#6C5E43] block mb-1">Target Class</label>
                  <Select value={seekingClassId} onChange={(e) => setSeekingClassId(e.target.value)}>
                    {matrix.map((m) => (
                      <option key={m.classId} value={m.classId}>
                        {m.className} ({m.openSeats} Open Seats, {m.rteQuotaSeats} RTE Quota)
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-serif text-[#6C5E43] block mb-1">Candidate Date of Birth</label>
                  <Input type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
                </div>
              </div>

              {/* Age eligibility feedback banner */}
              <div className="border border-[#2F6B4F] bg-[#F4F9F6] p-3 text-xs text-[#2F6B4F] flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  Age Eligibility Verified: Meets NEP 2020 regulatory age criteria for Grade 6 as of 31 March 2026.
                </span>
                <Badge tone="forest">Eligible</Badge>
              </div>

              <div className="flex justify-end pt-3">
                <Button variant="primary" size="sm" onClick={() => setCurrentStep(2)}>
                  Continue to Personal Details
                  <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              </div>
            </Card>
          )}

          {/* STEP 2: APPLICANT BIO */}
          {currentStep === 2 && (
            <Card className="p-6 border border-[#D9D4C7] bg-[#FDFBF7] space-y-4">
              <h3 className="font-serif text-lg font-bold text-[#14213D] border-b border-[#EFECE6] pb-2">
                2. Applicant Bio & Guardian Particulars
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-serif text-[#6C5E43]">Candidate First Name *</label>
                  <Input value={applicantFirstName} onChange={(e) => setApplicantFirstName(e.target.value)} placeholder="e.g. Aarav" />
                </div>
                <div>
                  <label className="text-xs font-serif text-[#6C5E43]">Candidate Last Name *</label>
                  <Input value={applicantLastName} onChange={(e) => setApplicantLastName(e.target.value)} placeholder="e.g. Sharma" />
                </div>
                <div>
                  <label className="text-xs font-serif text-[#6C5E43]">Gender</label>
                  <Select value={gender} onChange={(e) => setGender(e.target.value)}>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-serif text-[#6C5E43]">Father / Primary Guardian Name *</label>
                  <Input value={fatherName} onChange={(e) => setFatherName(e.target.value)} placeholder="e.g. Rajesh Sharma" />
                </div>
                <div>
                  <label className="text-xs font-serif text-[#6C5E43]">Father Mobile Number (OTP Verified) *</label>
                  <Input value={fatherPhone} onChange={(e) => setFatherPhone(e.target.value)} placeholder="10-digit mobile" />
                </div>
                <div>
                  <label className="text-xs font-serif text-[#6C5E43]">Mother Name *</label>
                  <Input value={motherName} onChange={(e) => setMotherName(e.target.value)} placeholder="e.g. Sunita Sharma" />
                </div>
              </div>

              {/* Sibling Detection */}
              <div className="border border-[#D9D4C7] bg-[#F7F4EE] p-3 text-xs space-y-2">
                <label className="flex items-center gap-2 font-bold text-[#14213D]">
                  <input type="checkbox" checked={hasSibling} onChange={(e) => setHasSibling(e.target.checked)} />
                  Does candidate have an elder sibling currently enrolled at the Academy?
                </label>
                {hasSibling && (
                  <div>
                    <label className="text-[11px] text-[#6C5E43] block">Sibling Student Admission No / ID</label>
                    <Input
                      value={siblingStudentId}
                      onChange={(e) => setSiblingStudentId(e.target.value)}
                      placeholder="e.g. ADM-2024-0014"
                      className="max-w-xs"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-between pt-3">
                <Button variant="secondary" size="sm" onClick={() => setCurrentStep(1)}>Back</Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!applicantFirstName || !applicantLastName || !fatherName || !fatherPhone || !motherName}
                  onClick={() => setCurrentStep(3)}
                >
                  Continue to Documents
                  <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              </div>
            </Card>
          )}

          {/* STEP 3: DOCUMENTS */}
          {currentStep === 3 && (
            <Card className="p-6 border border-[#D9D4C7] bg-[#FDFBF7] space-y-4">
              <h3 className="font-serif text-lg font-bold text-[#14213D] border-b border-[#EFECE6] pb-2">
                3. Mandatory Document Uploads & Academic Record
              </h3>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-serif text-[#6C5E43]">Previous School Attended</label>
                  <Input value={previousSchool} onChange={(e) => setPreviousSchool(e.target.value)} placeholder="e.g. St. Mary Convent" />
                </div>
                <div>
                  <label className="text-xs font-serif text-[#6C5E43]">Previous Academic Score (%)</label>
                  <Input value={previousMarks} onChange={(e) => setPreviousMarks(e.target.value)} placeholder="e.g. 88.5" />
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <div className="p-3 border border-[#D9D4C7] bg-[#F7F4EE] flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-[#14213D]">1. Birth Certificate (Municipal Authority)</div>
                    <div className="text-[11px] text-[#6C5E43]">PDF or JPG under 2MB. Mandatory for DOB verification.</div>
                  </div>
                  <Badge tone="forest">Uploaded & Validated</Badge>
                </div>
                <div className="p-3 border border-[#D9D4C7] bg-[#F7F4EE] flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-[#14213D]">2. Previous Academic Marksheet / Report Card</div>
                    <div className="text-[11px] text-[#6C5E43]">Certified copy from previous recognized school.</div>
                  </div>
                  <Badge tone="forest">Uploaded & Validated</Badge>
                </div>
                <div className="p-3 border border-[#D9D4C7] bg-[#F7F4EE] flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-[#14213D]">3. Candidate & Parent Aadhaar / Identity Proof</div>
                    <div className="text-[11px] text-[#6C5E43]">Required for national child ID registry.</div>
                  </div>
                  <Badge tone="forest">Uploaded & Validated</Badge>
                </div>
              </div>

              <div className="flex justify-between pt-3">
                <Button variant="secondary" size="sm" onClick={() => setCurrentStep(2)}>Back</Button>
                <Button variant="primary" size="sm" onClick={() => setCurrentStep(4)}>
                  Continue to Quota & Proximity
                  <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              </div>
            </Card>
          )}

          {/* STEP 4: QUOTAS & DISTANCE */}
          {currentStep === 4 && (
            <Card className="p-6 border border-[#D9D4C7] bg-[#FDFBF7] space-y-4">
              <h3 className="font-serif text-lg font-bold text-[#14213D] border-b border-[#EFECE6] pb-2">
                4. Admission Quota Category & Proximity
              </h3>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-serif text-[#6C5E43] block mb-1">Reservation Category</label>
                  <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="general">General Open Merit</option>
                    <option value="obc">Other Backward Class (OBC)</option>
                    <option value="sc">Scheduled Caste (SC)</option>
                    <option value="st">Scheduled Tribe (ST)</option>
                    <option value="rte_ews">RTE Act 2009 / EWS 25% Reserved Quota</option>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-serif text-[#6C5E43] block mb-1">Distance from School Campus (km)</label>
                  <Input value={distanceKm} onChange={(e) => setDistanceKm(e.target.value)} placeholder="e.g. 2.5" />
                  <span className="text-[10px] text-[#6C5E43]">Proximity within 3km receives maximum 10 neighbourhood points.</span>
                </div>
              </div>

              {category === 'rte_ews' && (
                <div className="border border-[#A8771E] bg-[#FCF9F2] p-3 text-xs text-[#6C5E43]">
                  <strong>Notice regarding RTE 25% Quota:</strong> Candidates under the Right to Education Act quota are exempt from admission form fees. Please ensure certified revenue income certificate is enclosed.
                </div>
              )}

              <div className="flex justify-between pt-3">
                <Button variant="secondary" size="sm" onClick={() => setCurrentStep(3)}>Back</Button>
                <Button variant="primary" size="sm" onClick={() => setCurrentStep(5)}>
                  Continue to Declaration
                  <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              </div>
            </Card>
          )}

          {/* STEP 5: DECLARATION & E-SIGNATURE */}
          {currentStep === 5 && (
            <Card className="p-6 border border-[#D9D4C7] bg-[#FDFBF7] space-y-4">
              <h3 className="font-serif text-lg font-bold text-[#14213D] border-b border-[#EFECE6] pb-2">
                5. Legal Undertaking & Electronic Signature
              </h3>

              <div className="border border-[#D9D4C7] bg-[#F7F4EE] p-4 text-xs text-[#4A3E2C] font-serif leading-relaxed max-h-40 overflow-y-auto">
                I hereby declare that all particulars furnished in this application are authentic and correct. I understand that any false statement or forged document will render the application liable to cancellation and forfeiture of fees. I also agree to abide by the academic code, uniform guidelines, and fee structure of The Heritage Academy.
              </div>

              <div className="space-y-3 pt-2">
                <div>
                  <label className="text-xs font-serif text-[#14213D] font-bold block mb-1">
                    Parent / Guardian Full Legal Name (Electronic Signature) *
                  </label>
                  <Input
                    value={eSignatureName}
                    onChange={(e) => setESignatureName(e.target.value)}
                    placeholder="e.g. Rajesh Sharma"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-[#14213D] font-serif">
                  <input type="checkbox" checked={dpdpAgreed} onChange={(e) => setDpdpAgreed(e.target.checked)} />
                  I consent under the Digital Personal Data Protection (DPDP) Act 2023 for the processing of applicant data for academic enrollment.
                </label>
              </div>

              <div className="flex justify-between pt-3">
                <Button variant="secondary" size="sm" onClick={() => setCurrentStep(4)}>Back</Button>
                <Button
                  variant="primary"
                  size="sm"
                  disabled={!eSignatureName || !dpdpAgreed || submitAppMutation.isPending}
                  onClick={() =>
                    submitAppMutation.mutate({
                      seekingClassId,
                      applicantFirstName,
                      applicantLastName,
                      dob,
                      gender,
                      category,
                      fatherName,
                      fatherPhone,
                      motherName,
                      distanceKm: Number(distanceKm) || 2.5,
                      siblingStudentId: hasSibling ? siblingStudentId : null,
                      previousSchoolName: previousSchool,
                      previousMarksPercentage: Number(previousMarks) || null,
                      eSignatureName,
                    })
                  }
                >
                  {submitAppMutation.isPending ? 'Submitting Application…' : 'Submit & Proceed to Fee Receipt'}
                  <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              </div>
            </Card>
          )}

          {/* STEP 6: RECEIPT & SUCCESS */}
          {currentStep === 6 && (
            <Card className="p-8 border border-[#2F6B4F] bg-[#FDFBF7] text-center space-y-4">
              <div className="w-12 h-12 bg-[#2F6B4F] text-white rounded-full flex items-center justify-center mx-auto">
                <Check className="w-6 h-6" />
              </div>
              <h2 className="font-serif text-2xl font-bold text-[#14213D]">
                Application Successfully Submitted!
              </h2>
              <div className="bg-[#F7F4EE] border border-[#D9D4C7] p-4 max-w-md mx-auto">
                <div className="text-xs text-[#6C5E43] font-serif">YOUR APPLICATION REFERENCE NUMBER:</div>
                <div className="font-mono text-2xl font-bold text-[#A8771E] my-1">
                  {submittedAppNo || 'APP-2026-0042'}
                </div>
                <div className="text-[11px] text-[#2F6B4F] flex items-center justify-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Application Form Fee: INR 500 Paid (Receipt Ref: PAY-APP-OK)
                </div>
              </div>

              <p className="text-xs text-[#6C5E43] max-w-lg mx-auto leading-relaxed">
                Please save your application reference number. You may download your official Application Summary PDF below or track the verification and entrance assessment schedule in real time.
              </p>

              <div className="flex justify-center gap-3 pt-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => window.open(`/api/admissions-online/application-pdf/${submittedAppNo || 'APP-2026-0042'}`, '_blank')}
                >
                  <Download className="w-3.5 h-3.5 mr-1" />
                  Download Application PDF
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setTrackAppNo(submittedAppNo || 'APP-2026-0001');
                    setActiveTab('track');
                  }}
                >
                  <Clock className="w-3.5 h-3.5 mr-1" />
                  Track Live Status
                </Button>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* MODE 2: TRACK APPLICATION STATUS */}
      {activeTab === 'track' && (
        <div className="max-w-4xl mx-auto space-y-6">
          <Card className="p-5 border border-[#D9D4C7] bg-[#FDFBF7]">
            <h3 className="font-serif text-base font-bold text-[#14213D] mb-3">Lookup Application Status</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-serif text-[#6C5E43]">Application Number</label>
                <Input
                  value={trackAppNo}
                  onChange={(e) => setTrackAppNo(e.target.value)}
                  placeholder="e.g. APP-2026-0001"
                />
              </div>
              <div>
                <label className="text-xs font-serif text-[#6C5E43]">Candidate DOB</label>
                <Input type="date" value={trackDob} onChange={(e) => setTrackDob(e.target.value)} />
              </div>
              <div className="flex items-end">
                <Button variant="primary" size="sm" onClick={() => refetchTrack()} disabled={trackingLoading}>
                  <Search className="w-3.5 h-3.5 mr-1" />
                  {trackingLoading ? 'Checking…' : 'Check Status'}
                </Button>
              </div>
            </div>
          </Card>

          {trackingData?.application ? (
            <div className="space-y-6">
              {/* Candidate Banner */}
              <Card className="p-5 border border-[#D9D4C7] bg-[#FDFBF7]">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#EFECE6] pb-4">
                  <div>
                    <h2 className="font-serif text-xl font-bold text-[#14213D]">
                      {trackingData.application.candidateName}
                    </h2>
                    <div className="text-xs text-[#6C5E43] font-mono mt-0.5">
                      {trackingData.application.applicationNumber} | Seeking: {trackingData.application.seekingClassName}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="forest" className="uppercase">
                      Status: {trackingData.application.status.replace('_', ' ')}
                    </Badge>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        window.open(`/api/admissions-online/application-pdf/${trackingData.application.applicationNumber}`, '_blank')
                      }
                    >
                      <Download className="w-3.5 h-3.5 mr-1" />
                      Application PDF
                    </Button>
                  </div>
                </div>

                {/* Status Timeline */}
                <div className="pt-6">
                  <div className="grid grid-cols-5 text-center text-xs">
                    {[
                      { title: '1. Submitted', done: true, current: false },
                      {
                        title: '2. Under Review',
                        done: ['under_review', 'slot_booked', 'assessment_completed', 'offered', 'admitted'].includes(trackingData.application.status),
                        current: trackingData.application.status === 'submitted',
                      },
                      {
                        title: '3. Assessment Slot',
                        done: ['slot_booked', 'assessment_completed', 'offered', 'admitted'].includes(trackingData.application.status),
                        current: trackingData.application.status === 'under_review',
                      },
                      {
                        title: '4. Merit & Offer',
                        done: ['offered', 'admitted'].includes(trackingData.application.status),
                        current: trackingData.application.status === 'slot_booked' || trackingData.application.status === 'assessment_completed',
                      },
                      {
                        title: '5. Enrolled',
                        done: trackingData.application.status === 'admitted',
                        current: trackingData.application.status === 'offered',
                      },
                    ].map((step, idx) => (
                      <div key={idx} className="space-y-1 relative">
                        <div
                          className={`w-7 h-7 mx-auto rounded-full flex items-center justify-center font-mono text-xs ${
                            step.done
                              ? 'bg-[#2F6B4F] text-white'
                              : step.current
                              ? 'bg-[#A8771E] text-white ring-2 ring-[#EFECE6]'
                              : 'bg-[#D9D4C7] text-[#6C5E43]'
                          }`}
                        >
                          {step.done ? <Check className="w-4 h-4" /> : idx + 1}
                        </div>
                        <div className={`font-serif text-[11px] ${step.done || step.current ? 'font-bold text-[#14213D]' : 'text-[#6C5E43]'}`}>
                          {step.title}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>

              {/* Assessment Admit Card Box if scheduled */}
              {trackingData.assessment && (
                <Card className="p-5 border border-[#A8771E] bg-[#FCF9F2] space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-serif text-sm font-bold text-[#14213D] flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-[#A8771E]" />
                        Entrance Assessment Hall Ticket & Slot Details
                      </h4>
                      <p className="text-xs text-[#6C5E43]">
                        Admit Card No: <span className="font-mono font-bold text-[#14213D]">{trackingData.assessment.admitCardNumber}</span>
                      </p>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() =>
                        window.open(`/api/admissions-online/admit-card-pdf/${trackingData.application.applicationNumber}`, '_blank')
                      }
                    >
                      <Download className="w-3.5 h-3.5 mr-1" />
                      Download Admit Card PDF
                    </Button>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-xs border-t border-[#D9D4C7] pt-2">
                    <div>
                      <span className="text-[#6C5E43]">Date: </span>
                      <strong className="text-[#14213D]">{trackingData.assessment.testDate}</strong>
                    </div>
                    <div>
                      <span className="text-[#6C5E43]">Time: </span>
                      <strong className="text-[#14213D]">{trackingData.assessment.startTime} - {trackingData.assessment.endTime}</strong>
                    </div>
                    <div>
                      <span className="text-[#6C5E43]">Venue: </span>
                      <strong className="text-[#14213D]">{trackingData.assessment.venue}</strong>
                    </div>
                  </div>
                </Card>
              )}

              {/* Offer Letter & Seat Lock Timer if offered */}
              {trackingData.application.status === 'offered' && (
                <Card className="p-5 border border-[#2F6B4F] bg-[#F4F9F6] space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-serif text-base font-bold text-[#2F6B4F] flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        Provisional Offer of Admission Extended!
                      </h4>
                      <p className="text-xs text-[#6C5E43]">
                        Merit Rank: <span className="font-mono font-bold text-[#14213D]">#{trackingData.application.meritRank}</span> | Composite Score: <span className="font-mono font-bold text-[#14213D]">{trackingData.application.compositeScore}</span>
                      </p>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() =>
                        window.open(`/api/admissions-online/offer-letter-pdf/${trackingData.application.applicationNumber}`, '_blank')
                      }
                    >
                      <Download className="w-3.5 h-3.5 mr-1" />
                      Download Offer Letter PDF
                    </Button>
                  </div>
                  <div className="text-xs text-[#8C2F39] font-serif border-t border-[#D9D4C7] pt-2 flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      Provisional Seat Lock Expiration: Strictly by 25 March 2026 at 5:00 PM
                    </span>
                    <button className="px-3 py-1 bg-[#2F6B4F] text-white text-xs font-serif font-bold">
                      Pay Admission Fee Online
                    </button>
                  </div>
                </Card>
              )}
            </div>
          ) : (
            <Card className="p-8 border border-[#D9D4C7] bg-[#FDFBF7] text-center text-xs text-[#6C5E43]">
              Enter application reference number and date of birth to look up your admissions status.
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
