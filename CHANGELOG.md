# Changelog — Edugex School ERP

All notable changes and architectural milestones for Edugex are documented in this file.

---

## [Phase 1.0.0] — 2026-11-07

### Core Platform & Architecture
- **Cloudflare Edge Monorepo**: Configured monorepo comprising `@edugex/web`, `@edugex/api`, `@edugex/shared`, and `@edugex/ui`.
- **Cloudflare D1 Database**: Designed and implemented 23 SQLite database tables via Drizzle ORM, with automated versioned migrations in `apps/api/d1/migrations/0001_initial.sql`.
- **Cloudflare KV Sessions**: Implemented stateless session caching with automatic expiration and rate limiting in KV.
- **Cloudflare R2 Storage**: Integrated signed streaming endpoints for avatar and official document storage.
- **Institutional Design System**: Built bespoke design tokens, typography, and UI primitives adhering to strict requirements:
  - Self-hosted *Newsreader*, *IBM Plex Sans*, and *IBM Plex Mono* fonts.
  - Institutional paper and surface palette (`#F7F4EE`, `#FFFFFF`, `#14213D`, `#5B6475`, `#E3DED3`, `#A8771E`, `#8C2F39`, `#2F6B4F`).
  - Living design system documentation page at `/design`.

### Authentication & Multi-Tenant RBAC
- **Custom WebCrypto Security**: Implemented `PBKDF2-SHA256` password hashing with per-user salt and timing-safe password comparison.
- **Session Protection**: HttpOnly SameSite secure cookie management, anti-CSRF token verification, and brute-force login rate limiting.
- **First Login Policy**: Mandatory forced password rotation flow on initial user credential activation.
- **Granular RBAC**: Defined role-permission matrix with support for tenant-scoped custom roles. Centralized `requirePermission(resource, action)` middleware.
- **Super Admin Impersonation**: Implemented secure "Login As" feature for multi-school platform troubleshooting with complete audit logs and one-click revert banner.
- **Two-Factor Authentication**: RFC 6238 TOTP enrollment and OTP verification.

### Institutional Configuration & Academic Structure
- **Institution Profile**: Configured board affiliations (CBSE, ICSE, State Board), affiliation numbers, official letterhead, and digital signature authorization.
- **Academic Years & Terms**: Configured multi-term academic calendars, Indian fiscal academic cycle (April–March), and holiday lists.
- **House System & Grading**: Support for house names/colors and CBSE 9-point grading scale templates.
- **Academic Hierarchy**: Classes 1 through 12, sections, scholastic/co-scholastic subjects, subject-teacher allocations, and class teacher assignments.

### People & Records
- **Student Master**: Comprehensive student profiles with admission numbers, roll numbers, medical notes, blood groups, and R2 document uploads.
- **Guardian Linking**: Multi-guardian support per student with primary contact designation and emergency contact details.
- **Sibling Links**: Bi-directional relationship tracking for enrolled siblings.
- **Staff Master**: Faculty directory tracking designations, departments (Sciences, Humanities, Arts), qualifications, and employment dates.
- **CSV Bulk Intake Engine**: Two-stage validation pipeline with client-side preview, row-level Zod error reporting, and downloadable CSV error reports.
- **Export Sanitization**: CSV export with formula injection mitigation (prepending `'` to `=`, `+`, `-`, `@`).

### Admissions Lifecycle
- **Enquiry Pipeline**: Stage progression tracking (`New`, `Contacted`, `Visit Scheduled`, `Applied`, `Admitted`, `Rejected`).
- **Application Dossier**: Formal application capture with document checklist tracking (Birth Certificate, Transfer Certificate, Previous Marks, Aadhar).
- **Assessment Scheduling**: Entrance exam and interview scheduling with evaluator scoring notes.
- **One-Click Enrollment**: Direct conversion of approved applications into active student records with auto-generated formatted admission numbers.

### Promotion, Transfers & Official Certificates
- **Batch Promotion Tool**: Class-wide roster review with promote/detain decisions and rollover into the next academic year.
- **Certificate Registry**: Official generation of Transfer Certificates (TC) and Bonafide Certificates formatted with institutional letterhead and print stylesheets.

### Observability & Dashboards
- **Audit Logs**: Immutable logging of all create/update/delete actions with user identity, timestamp, IP address, and JSON diffs.
- **Role Dashboards**: Real-time operational dashboards for Principal, Office Staff, Teacher, and Parent personas.
- **Global Search (`⌘K`)**: Unified command palette searching across students, staff, guardians, and app navigation.

---

## [Phase 2.0.0] — 2026-11-13

### Attendance & Leave Management
- **Classroom Daily Roll Call**:
  - Rapid roll call register with single-click "Mark All Present" and click-to-toggle exception status pills (`Present`, `Absent`, `Late`, `Half Day`, `Medical Leave`).
  - Period-wise attendance capture with audit trail recording marking staff and timestamp.
  - Monthly register matrix rendering day-by-day status grid with automated percentage calculations.
  - CBSE 75% attendance threshold enforcement with automated Defaulters warning banner flagging pupils below the minimum threshold.
- **Faculty & Staff Attendance**:
  - Daily staff clock-in/attendance recording with monthly summary.
  - Staff leave balances tracking Casual Leave (CL), Sick Leave (SL), and Earned Leave (EL).
  - Online parent leave application submission with administrative approval / rejection workflow and audit notes.

### Timetable & Scheduling
- **Master Period Structure**:
  - Dynamic periods builder supporting 8 standard periods, morning assembly, recess bells, and custom start/end timings.
- **Weekly Schedule Matrix**:
  - Interactive grid viewable by Class/Section and by Individual Faculty member.
  - Real-time conflict & clash detection algorithm preventing teacher double-booking and classroom double-booking.
  - Teacher substitution workflow for assigning substitute faculty with audit tracking and reason logs.
  - Printable timetable grid stylesheet.

### Examinations, CBSE Grading & Pure-JS PDF Generation
- **Assessment Structure**:
  - Term weighting configurations (Unit Tests, Mid-Term, Pre-Board, Annual Examinations).
  - Subject-wise examination schedules with date, start/end time, maximum marks, and pass marks.
- **Spreadsheet Marks Entry**:
  - High-efficiency tabular marks entry with keyboard `Enter` (next student) and `Tab` (next cell) navigation.
  - Automated marks lock upon completion to ensure integrity.
  - Formal Unlock Request modal requiring audit justification and administrative review.
- **CBSE 9-Point Grading Engine**:
  - Deterministic conversion to CBSE grading scale (`A1: 91-100` [GP 10.0], `A2: 81-90` [GP 9.0], `B1: 71-80` [GP 8.0], `B2: 61-70` [GP 7.0], `C1: 51-60` [GP 6.0], `C2: 41-50` [GP 5.0], `D: 33-40` [GP 4.0], `E1/E2: Fail`).
  - Cumulative Grade Point Average (CGPA) computation with best-of-N subject rules, compartment qualification, and essential repeat detection.
- **Pure-JS PDF Engines (`@edugex/pdf`)**:
  - Cloudflare Worker compatible pure-JS PDF generation using `pdf-lib` without external headless browser dependencies.
  - **Official A4 Report Card PDF**: Full institutional letterhead, affiliation header, pupil particulars, tabular scholastic evaluation, co-scholastic grading, teacher remarks, and dual signature blocks.
  - **Admit Card / Hall Ticket PDF**: Candidate photo box, examination timetable schedule, room/desk allocation, candidate instructions, and principal signature block.
- **Automated Seating Plan**:
  - Exam seating plan generator interleaving adjacent students from different classes/sections to maintain testing integrity.
- **Executive Result Analytics**:
  - Principal dashboard analyzing subject pass percentages, class averages, and grade distributions.

### Teaching Tools & Coursework
- **Syllabus & Lesson Plan Tracker**:
  - Chapter and topic-level curriculum progress tracking comparing planned teaching periods vs completed periods.
  - Visual completion progress bars per subject and section.
- **Homework & Digital Assignments**:
  - Assignment creation with due dates, maximum scores, and instructions.
  - Student online solution submission with text responses and Google Drive/document link attachments.
  - Teacher grading and evaluative feedback interface.
- **Study Materials Repository**:
  - Access to downloadable revision notes, NCERT solutions, chapter summaries, and presentation decks categorized by class and subject.

### Institutional Communication & Collaboration
- **Targeted Notice Board**:
  - Circulars with audience targeting (Whole School, Class-specific, Faculty-only) and priority levels (`Normal`, `Important`, `Urgent`).
  - Per-user read receipt tracking with visual read counters.
- **Calendar & Events**:
  - School event management (Sports Day, Science Exhibition, Annual Function) with RSVP tracking (`Attending`, `Declined`, `Tentative`).
- **Parent-Teacher Meeting (PTM)**:
  - 15-minute slot management with direct booking for parents and in-person / video meeting modes.
- **Secure Messaging Threads**:
  - Contextual direct parent-teacher chat channels linked to student records.

### Library Catalog & Conduct Registry
- **Library Accession & Circulation Desk**:
  - Searchable accession book catalog tracking ISBN, authors, available copies, and rack locations.
  - Member book checkout and return desk with automated ₹2/day overdue fine calculation.
- **Student Conduct, Wellbeing & Honors**:
  - Formal logging of co-curricular honors, Olympiad medals, and pastoral/disciplinary incidents with severity ratings.

### Specialized Persona Portals
- **Faculty Portal**:
  - Daily teaching schedule widget showing Periods 1 to 8 with bell timings and room allocations.
  - Urgent alerts for pending classroom attendance marking and open exam marks entry windows.
  - Active homework evaluation queue and class teacher roster.
- **Parent & Guardian Portal**:
  - Multi-child switcher allowing parents with multiple enrolled pupils to seamlessly switch between children.
  - Real-time today attendance status pill and overall attendance ratio gauge with CBSE eligibility check.
  - Active homework due dates, PTM slot booking details, and Term 1 examination result breakdown.
  - One-click download of the official Term 1 Report Card (PDF).
  - Phase 3 Fee Ledger preview card clearly indicating upcoming Razorpay online payment integration.
- **Student Portal**:
  - Personalized daily period timetable with bell timings and teacher allocations.
  - Coursework submission modal allowing students to submit homework solutions and document links.
  - Direct downloads for class study materials, exam Admit Cards, and Term Report Cards.

---

---

## [Phase 3.0.0] — 2026-11-13

### Fee Management & POS Collection Desk
- **Fee Heads & Structures Master**:
  - Chart of accounts linked billing heads (Tuition, Development, Laboratory, Transport, Uniforms).
  - Class-wise fee structures categorized by admission quota (`general`, `rte`, `merit`, `staff_ward`).
  - Multi-installment schedules (Quarter 1, Quarter 2, Quarter 3) with custom due dates, grace periods, and daily late fine calculators.
  - Concession and waiver policies (RTE 25%, Sibling 10%, Merit 20%, Staff Ward) with automated net demand calculation.
- **Counter POS Collection Desk**:
  - High-velocity student lookup by name, roll number, or admission number.
  - Outstanding installment ledger with heads breakdown, concessions, and net payable.
  - POS collection modal supporting Cash, UPI, Net Banking, POS Card, and Cheque/DD with transaction reference capture.
  - Atomic sequential receipt numbering (`REC-YYYY-XXXXX`) without gaps or duplicates across concurrent transactions.
  - Automated double-entry general ledger posting (`1001 Cash` / `1002 Bank` Dr, `4001 Fee Income` Cr) upon receipt issuance.
- **Pure-JS PDF Fee Receipt Engine**:
  - Native `pdf-lib` vector receipt generator without headless browser overhead.
  - Formatted with institutional letterhead, affiliation number, receipt serial, student details, head breakdown, payment mode, and cashier signature block.
  - Instant streaming download at `/api/fees/receipts/:id/pdf`.
- **Online Payment Gateway & Parent Fee Portal**:
  - Mock Razorpay order creation (`/api/fees/orders`), verification, and webhook handlers.
  - Interactive Parent Portal card displaying live fee demands, due dates, "Pay via Razorpay / UPI" modal checkout, and payment history with PDF receipt downloads.

### Double-Entry Bookkeeping & Financial Reporting
- **Chart of Accounts**:
  - Comprehensive general ledger adhering to educational accounting standards (Assets, Liabilities, Equity/Corpus, Revenue, Expenses).
  - Real-time balance computation based on debit/credit movements and opening balances.
- **General Journal Book**:
  - Chronological voucher ledger tracking entry number, date, narration, source origin, and line items.
  - Strict invariant check `assertJournalBalanced(sum(debits) === sum(credits))` enforced at both client and API levels.
  - Custom multi-line voucher creation modal with real-time debit/credit balance indicator.
- **Financial Statements**:
  - **Trial Balance Matrix**: Real-time compilation of debit and credit balances with balanced status badge.
  - **Income & Expenditure Statement**: Educational operating statement separating operating revenues and operational expenditures with net surplus/deficit computation.
  - **Balance Sheet**: Application of funds (Assets) matched against sources of funds (Capital, Reserves, and Liabilities).
- **Vendor Purchase Bills & Budgets**:
  - Supplier purchase bills tracking publishers, uniform vendors, fuel depots, and lab suppliers.
  - Departmental budget allocations vs actual spent variance tracking with visual percentage utilization gauges.
  - Financial year closing and ledger locking mechanism (`/api/accounts/lock-year`).

### Staff Payroll & Indian Statutory Compliance
- **Staff Salary Structure Master**:
  - Itemized salary components: Basic Pay, Dearness Allowance (DA), House Rent Allowance (HRA), and Special Allowances.
  - Indian statutory deduction rules: Employees' Provident Fund (EPF 12% on Basic+DA), Employees' State Insurance (ESI 0.75% for Gross ≤ ₹21,000), Professional Tax (PT ₹200/month), and Monthly Tax Deducted at Source (TDS).
- **Monthly Payroll Run Generator**:
  - Pro-rata salary computation integrating faculty and staff attendance for unpaid absences.
  - Workflow transitions: `Draft` → `Approved` → `Disbursed`.
  - Disbursed runs trigger automated multi-line balanced journal postings (`5001 Staff Salaries` Dr, `2002 EPF Payable` Cr, `2003 PT Payable` Cr, `1002 Operating Bank A/C` Cr).
- **Pure-JS PDF Payslip Engine**:
  - Worker-compatible PDF generation via `pdf-lib` streaming from `/api/payroll/payslips/:id/pdf`.
  - Standardized Indian format with employee code, designation, working days, earnings table, deductions table, and net take-home pay.
- **Disbursement & Bank Advice**:
  - One-click Bank Advice CSV export (`/api/payroll/runs/:id/bank-advice`) formatted for corporate internet banking bulk NEFT/RTGS batch processing.
  - Staff salary advance and loan ledger with monthly pro-rata recovery.

### Transport Fleet & Hostel Facilities
- **Transport Fleet & RTO Compliance**:
  - Vehicle register with seating capacity, model, driver details, and contact numbers.
  - Real-time document health check tracking Fitness, Insurance, and PUC pollution expiry dates with prominent `< 30-day` compliance warning badges.
  - Bus routes and pickup/drop stops with morning and afternoon departure bell timings.
  - Student bus allocation mapping.
- **Hostel & Residential Boarding**:
  - Multi-building hostel master (Boys, Girls, Co-ed) with resident wardens.
  - Room inventory tracking floors, room types (`ac`, `non_ac`), capacity, and active bed occupancy.
  - Student bed allocation matrix.
  - Reception visitor gate logbook recording visitor name, contact, relationship, student visited, and in/out timestamps.

### Inventory, Store & Fixed Asset Register
- **Consumables & Store Inventory**:
  - Stock ledger tracking school uniforms, textbooks, notebooks, stationery, and science laboratory supplies.
  - Real-time stock levels with automated low-stock warning badges when `quantityOnHand <= reorderLevel`.
  - Fast counter stock issue and retail sales modal with automatic quantity on hand deductions.
- **Fixed Asset Register**:
  - Institutional asset register for furniture, IT hardware, smart whiteboards, lab equipment, and school buses.
  - Historical purchase cost, useful life in years, estimated salvage value, and annual straight-line depreciation calculations.

### Executive Rollup Analytics & Specialized Dashboards
- **Principal & Executive Overview**:
  - Multi-metric executive cards: Total strength, faculty count, student attendance ratio, fee collections vs pending dues, revenue vs expenses operating surplus, fleet compliance %, and hostel occupancy %.
- **Accounts Officer Dashboard**:
  - Operational desk for finance staff: Today's collections, mode breakdown, pending student dues, defaulters count, pending purchase bills, and instant receipt PDF downloads.
- **Parent Portal Upgrade**:
  - Live fee demand card, instant online payment checkout modal, and historical receipt PDF downloads.

### Cloudflare Platform Hardening & Production Operations
- **Database Schema & Migrations**:
  - Cloudflare D1 migration `0003_phase3.sql` executing 78 SQL commands across 34 tables.
  - All financial amounts strictly stored as integer paise (`amount_paise integer`) with zero floating-point drift.
  - Strict multi-tenancy enforcement with `school_id` scoping and foreign key cascade protections.
- **Quality Gate**:
  - 100% clean TypeScript typecheck across all 11 monorepo packages.
  - 40/40 unit tests passing with zero failures.
  - ESLint passing with zero warnings and zero errors.
  - Fast client production build in 1.26s.

---

## Complete Project Milestones Achieved

- [x] **Phase 1**: Core Architecture, D1 Database, KV Sessions, Custom WebCrypto Auth, RBAC, Academic Hierarchy, Student/Staff Directory, Admissions Pipeline, TC Certificates, and Audit Logs.
- [x] **Phase 2**: Daily Attendance Register, Master Timetable & Conflict Detection, CBSE 9-Point Grading Scale, Pure-JS A4 Report Cards & Admit Cards, Coursework/Homework, School Notices & Bulletins, Library Catalog, Student Conduct, and Specialized Portals.
- [x] **Phase 3**: Fees & POS Counter Collection, Sequential Receipting (`REC-YYYY-XXXXX`), Double-Entry Bookkeeping & General Journal, Trial Balance, Income & Expenditure, Balance Sheet, Staff Payroll & Indian Statutory Deductions (EPF, ESI, PT, TDS), PDF Payslips, Bank Advice CSV, Transport Fleet Compliance Alerts, Hostel Bed Matrix & Visitor Logs, Store Inventory & Fixed Asset Depreciation, Executive Analytics, and Accounts Officer Dashboard.
- [x] **Phase 8**: Offline Marks Intake & CSV Upload, Exam Cell Readiness Matrix, One-Click Results Generation Engine (Grace Marks, Compartment Rules, CBSE 9-Point Scale, Fee-Clearance Hold, Class/Section Ranks), Pure-JS Vector Tabulation Broadsheets (A4 Landscape / A3), Academic Excellence Topper Certificates, Laser-Printable Report Cards, and Formal Re-Evaluation Tracking.

---

## [Phase 8.0.0] — 2026-11-13

### Offline Marks Capture & CSV Ingestion Pipeline
- **Roster Template Generator**: One-click generation of student roster CSV templates populated with admission numbers, roll numbers, and names.
- **Two-Stage Upload Engine**:
  - Live client & server preview parsing with row-by-row error detection.
  - Automatic identification of standard special codes: `AB` (Absent), `ML` (Medical Leave), `EX` (Exempted), `WH` (Withheld).
  - Validation against schedule bounds, verifying entered scores do not exceed component maximum marks.
  - Safe commit endpoint persisting marks to `exam_marks` and logging to `exam_marks_uploads`.

### One-Click Calculation Engine (`@edugex/shared`)
- **Automated Results Generation**:
  - Pure deterministic calculation module running in edge environments (Cloudflare Workers / D1).
  - Aggregate scores, component weightings, percentages, and grade assignments.
  - **Grace Marks Engine**: Automatic discretionary grace marks distribution (up to 5 marks across max 2 failed subjects) according to board policy.
  - **Compartment Classification**: Automatic classification of students failing up to 2 subjects into `compartment`.
  - **Fee-Clearance Hold**: Automatic withholding of report card visibility (`feeHold = true`) for students with overdue balances.
  - **Attendance Policy Gate**: Checking student attendance against the 75% CBSE threshold.
  - **Class & Section Rank Computation**: Simultaneous generation of Standard Competition (`1, 2, 2, 4`) and Dense ranking (`1, 2, 2, 3`).

### Pure-JS PDF Generation & Printing Suite (`@edugex/pdf`)
- **Tabulation Broadsheet PDF**:
  - Pure-JS vector PDF generator rendering A4 landscape / A3 multi-subject ledgers with summary statistics.
  - Automatic `DRAFT` diagonal watermark for unapproved runs; automatically removed upon Principal approval.
- **Academic Merit Topper Certificate**:
  - Formal certificate rendering school crest, student particulars, rank achievement, percentage, and signature blocks.
- **Batch Report Card Printing**:
  - Enhanced report cards with draft watermarks and withheld notifications for students on fee hold.
  - In-memory PDF merging (`mergePdfDocuments`) for continuous laser-printer batch jobs.

### Web UI & Exam Cell Operational Console (`apps/web`)
- **Five-Tab Dedicated Exam Cell Workspace**:
  - **Broadsheet Ledger**: Searchable, filterable student performance ledger with subject columns and status badges.
  - **Marks Capture & CSV Upload**: Drag-and-drop CSV importer with live error reporting.
  - **Result Generator & Readiness**: Real-time readiness matrix tracking schedule entry completion and past generation audit runs.
  - **Report Cards & Certificates**: Student cards hub with direct links to printable PDFs.
  - **Re-Evaluations Console**: Formal re-checking request logging and resolution tracking.

---

## [Phase 4.0.0] — 2026-11-13

### Student 360 Longitudinal Profile & Early Warnings
- **Multi-Year Longitudinal Profile Engine (`@edugex/shared/student360_engine`)**:
  - Longitudinal chronological event feed combining attendance incidents, disciplinary logs, academic achievements, homework streaks, and counselling interactions.
  - Early warning rules engine supporting customizable rules (`attendance_below`, `marks_drop`, `repeated_late`, `unpaid_dues`, `homework_streak`) with severity tiers (`low`, `medium`, `high`, `critical`).
  - Term-over-term growth trends and CBSE academic rating computation.
- **Role-Gated Privacy & Confidentiality**:
  - Sensitive counselling records and disciplinary flags restricted to Counsellors, Principals, and Vice Principals.
- **Pure-JS Student Dossier PDF (`@edugex/pdf/student-dossier`)**:
  - Multi-year cumulative dossier document with student profile summary, early warning history, academic growth timeline, and co-curricular accolades.
- **Web UI (`apps/web/src/pages/Student360.tsx`)**:
  - Unified 360 profile view with real-time student switcher, key performance KPI metrics, category-filtered timeline, and digital portfolio showcase.

### Live Bus Tracking, Geofencing & Driver PWA
- **GPS Telemetry & Transit Math (`@edugex/shared/transport_engine`)**:
  - Haversine distance, speed, and geofence boundary calculation.
  - Real-time stop ETA calculation with sequence tracking and delay estimates.
  - Speed limit monitoring with overspeed violation alert triggers.
- **Fleet Management & Hardware Telemetry API (`apps/api/src/routes/transport_live.ts`)**:
  - High-frequency GPS ping ingestion endpoint supporting both hardware AIS-140 device serials and Driver PWA streams.
  - Boarding and deboarding event tracking with real-time stop verification.
- **Dual-Mode Web Experience (`apps/web/src/pages/BusTracking.tsx`)**:
  - **Parent View**: Live bus location radar, route timeline with dynamic ETAs, and speed/battery status indicators.
  - **Driver PWA Console**: 1-tap trip start/finish, stop arrival controls, and 1-tap student boarding/deboarding actions.

### Campus Safety, Gate Management & Visitor Badges
- **Gate Entry / Exit Logging & Scanner (`apps/api/src/routes/safety.ts`)**:
  - High-speed QR card and RFID gate check-in/check-out scanning for students, staff, and visitors.
  - Late arrival and early exit automated logging with authorization audit tracking.
- **Authorized Pickups & Anti-Abduction Protection**:
  - Multi-guardian authorized pickup registry with verified photos, relationship credentials, and emergency revocation blocking.
- **Visitor Pass Management & Pure-JS Badge Printing (`@edugex/pdf/visitor-badge`)**:
  - Digital visitor registry with host staff allocation, purpose capture, and overstay tracking.
  - Instant pure-JS 4x3-inch visitor pass PDF generation with verification QR codes.
- **Campus Safety & Emergency Center (`apps/web/src/pages/CampusSafety.tsx`)**:
  - Five-tab operations console: Gate Scan Terminal, Authorized Pickups, Visitor Passes, Emergency Broadcast & Evacuation Roll-Call Board, and POSH/Child Protection Incident Register.

### Student Health, Infirmary Triage & Special Needs IEP
- **Infirmary Daily Triage & Clinic Log (`apps/api/src/routes/health.ts`)**:
  - Digital clinical triage tracking vital signs, symptoms, medication dispensing, cot rest durations, and parent emergency alerts.
- **Health Profiles & Screenings**:
  - Student health profiles with blood group, allergies, chronic conditions, and emergency contacts.
  - Annual physiological screenings (BMI percentiles, Snellen vision acuity, dental records).
- **Special Needs IEP Registry**:
  - Individualized Education Plans (IEP) tracking clinical diagnoses, accommodation provisions, shadow teacher allocations, and quarterly goal progress.
- **Health Console UI (`apps/web/src/pages/HealthInfirmary.tsx`)**:
  - Dedicated medical workspace for school nurses and medical officers.

### Parent Engagement & Family Hub
- **Mobile-First Family Portal (`apps/web/src/pages/ParentPortal.tsx`)**:
  - Sibling switcher for multi-child families with seamless context toggling.
  - Daily "Today at School" snapshot summarizing attendance, current timetable period, and fee balances.
  - Class Diary feed with 1-tap digital parent acknowledgements.
  - Digital consent forms with timestamped, IP-stamped cryptographic e-signatures.
  - Integrated family helpdesk ticketing with SLA tracking.

---

## [Phase 5.0.0] — 2026-11-13

### Teacher Workspace & Academic Depth
- **Comprehensive Question Bank Engine (`packages/shared/blueprint_engine`)**:
  - Multi-subject question repository categorised by Chapter, Topic, Difficulty (`easy`, `medium`, `hard`), and Bloom's Taxonomy cognitive levels (`remember`, `understand`, `apply`, `analyze`, `evaluate`, `create`).
  - Support for multiple question modalities: Multiple Choice (MCQ), Short Answer, Long Answer, Fill-in-the-blank, True/False, Match the column, and Case-Based reasoning.
- **Blueprint-Driven Multi-Set Question Paper Generator**:
  - Blueprint schema validation guaranteeing strict section mark allocations, difficulty constraints, and cognitive balance.
  - Question selection engine with automated rotation and question shuffling to generate Set A, Set B, and Set C test papers.
- **Pure-JS Question Paper PDF Suite (`packages/pdf/question-paper`)**:
  - Formatted CBSE/ICSE exam question papers with institutional crest, general instructions box, section banners, MCQ choice layout, and margin marks.
- **Lesson Planning & HOD Supervisory Approvals**:
  - Structured daily/weekly lesson plan authoring with learning outcomes, pedagogy, resources, and assessment strategies.
  - HOD pedagogical review workflow with feedback and approval states.
- **Remedial Cohorts & Learning Deficit Support**:
  - Automated low-performer cohort identification with baseline vs. current score tracking and individualized support notes.
- **Teacher Workspace Web UI (`apps/web/src/pages/TeacherWorkspace.tsx`)**:
  - 4-tab educator portal: Question Bank, Blueprints & Sets Generator, Lesson Plans, and Remedial Cohorts.

### Staff HR Lifecycle & Campus Helpdesk
- **Recruitment Pipeline & Vacancies (`apps/api/src/routes/hr_lifecycle.ts`)**:
  - End-to-end job opening requisition, applicant tracking, and interview scoring.
  - Pure-JS Offer Letter & Appointment Letter generator (`packages/pdf/staff-offer-letter`) with compensation breakdown and acceptance covenants.
- **Staff POCSO, Police & Compliance Verification**:
  - Mandatory compliance tracking for POCSO declarations, police verification records, medical certificates, and teacher credential audits with expiry alerts.
- **Duty Rosters & Biometric Punch Logs**:
  - Automated scheduling of morning assembly supervision, bus duty, gate monitoring, and exam hall invigilation.
  - Biometric device punch ingestion with attendance regularisation approval requests.
- **Campus Facility Maintenance Helpdesk**:
  - Ticketing portal for electrical, plumbing, civil, and IT equipment repairs with SLA tracking and completion sign-off.
- **HR Lifecycle Web UI (`apps/web/src/pages/HrLifecycle.tsx`)**:
  - 4-tab administrative console for HR, campus supervisors, and facility managers.

### Accounts Depth, Treasury & Statutory Tax Engine
- **Bank Statement Reconciliation Engine (`packages/shared/bank_reconciliation_engine`)**:
  - High-precision transaction matching against fee receipts and purchase bills using UTR reference parsing, amount equality, and configurable +/- 3-day value date windows.
- **Cheque Register & Bounce Management**:
  - Full tracking of incoming cheques (Received, Deposited, Cleared, Bounced) with automated ₹500 bounce charge debit applied to student fee accounts.
- **Fee Refunds & Caution Deposit Settlement**:
  - Multi-tier refund authorization for TC departures, caution deposits, and overpayments with audit trails.
- **Indian Statutory Payroll & Tax Engine (`packages/shared/tax_engine`)**:
  - Provident Fund (EPF 12% subject to ₹15,000 statutory ceiling) and Employee State Insurance (ESI 0.75% / 3.25% for gross <= ₹21,000).
  - Monthly TDS withholding calculation according to the Indian New Tax Regime slabs.
  - Tally-compatible XML daybook voucher exporter with standard debit/credit accounting entries.
- **Accounts Depth Web UI (`apps/web/src/pages/AccountsDepth.tsx`)**:
  - 4-tab treasury workspace: Bank Reconciliation, Cheque Register, Fee Refunds, and Tally XML & Statutory Tax summaries.

### Executive Governance, Approvals & School Presets
- **Unified Institutional Approvals Inbox (`apps/api/src/routes/management.ts`)**:
  - Single centralized approval hub for leaves, fee concessions, question papers, and fee refunds.
- **UDISE+ & RTE 25% Quota Compliance**:
  - Automated calculation of RTE Section 12(1)(c) disadvantaged group 25% quota fulfillment, Student-Teacher Ratio (STR) monitoring, and girl-to-boy gender parity indices.
- **Dynamic School-Type Preset Engine (`packages/shared/school_presets_engine`)**:
  - Instant re-configuration of the platform across 8 school archetypes: K-12 CBSE/ICSE, Playschool/Montessori, Senior Secondary Junior College, Residential Boarding, Competitive Coaching Academy, Special Needs Inclusive, Vocational Skills Institute, and Multi-Branch Trust Group.
  - Non-destructive feature flag toggles and contextual terminology adaptation (Grade/Class, Teacher/Faculty, Term/Semester).
- **Executive Governance Web UI (`apps/web/src/pages/ManagementCompliance.tsx`)**:
  - 3-tab executive dashboard for Principals, Trustees, and Directors.

---

## [Phase 7.0.0] — 2026-11-14

### Built-in LMS & Content Studio
- **Curriculum Course Spaces & Hierarchy (`apps/api/src/routes/lms.ts`)**:
  - Automatic class-subject spaces and extra curricular offerings (Olympiad, Remedial, Skill).
  - Module chapters with prerequisites (`evaluateCoursePrerequisites`) and scheduled release dates.
  - Multi-modal content items: Rich notes with KaTeX equations, R2 file attachments, video lessons with resume tracking, and embedded quizzes.
- **Note Broadcast Engine**:
  - Push study notes/formula sheets directly to classes and sections with in-app tracking.
- **Course Collaboration & Doubt Resolution**:
  - Pinned announcement threads and threaded discussion boards with resolution markers.
  - Private doubt submission queue for students with direct routing to lead teachers and 1-click FAQ promotion.
- **Milestone Badges & Pure-JS Certificate (`@edugex/pdf/course-certificate`)**:
  - Automated milestone badge evaluator (`evaluateMilestoneBadges`).
  - Verifiable landscape Course Completion Certificate PDF with school header, student ID, verification QR box, and digital signatures.
- **LMS Studio UI (`apps/web/src/pages/LmsCourses.tsx`)**:
  - 4-tab educator & student studio: Curriculum Modules, Push Notes, Discussions, and Doubts Hub.

### Online CBT Exam Arena & Proctoring
- **Server-Authoritative Distraction-Free Exam Arena (`apps/web/src/pages/OnlineExamArena.tsx`)**:
  - Mobile-first, calm test hall with questions stripped of answer keys.
  - Persistent server countdown timer, autosave buffer with online/offline reconnect sync.
  - Color-coded question palette (Answered, Not Answered, Flagged for Review, Current).
  - Rule-based transparent integrity monitoring: window blur and tab-switch logging (`exam_proctoring_logs`) with violation warnings and disciplinary audit tracking.
  - Instant digital submission receipt modal with cryptographic reference ID.

### Automated Grading, Psychometrics & Gradebook Sync
- **Multi-Modal Grading Engine (`@edugex/shared/exam_grading_engine`)**:
  - Single MCQ, Multi-select MCQ (with partial credit and wrong-selection penalties), True/False, Fill-in-the-blank (synonyms and case rules), and Numerical (absolute delta and percentage tolerances).
  - Proctoring integrity score calculator (`calculateIntegrityScore`).
  - Psychometric Item Analysis (`calculateItemAnalysis`): Difficulty index ($p$-value), Discrimination index ($d$-value), and quality classification.
- **Subjective Answer Evaluation & Invigilator Radar (`apps/web/src/pages/ExamGradingAnalytics.tsx`)**:
  - Real-time candidate radar monitoring network heartbeats and tab departure incidents.
  - Side-by-side subjective question grader with scoring rubrics and qualitative feedback.
  - 1-click synchronization of CBT exam percentages into the official ERP Gradebook marksheet (`mapCbtScoreToGradebook`).
- **Student CBT Performance Dossier PDF (`@edugex/pdf/cbt-result-dossier`)**:
  - Itemized PDF dossier with question summary, student response, model answer, marks breakdown, and examination seal.

---

## [Phase 9.0.0] — 2026-11-14

### Public School Website CMS & Block Builder
- **Headless Website & Branding Studio (`apps/api/src/routes/cms.ts`)**:
  - Cloudflare custom domain & subdomain routing per school tenant with zero external logins.
  - Page builder with fixed, high-typography block system: Hero with photo, Key Metrics stats counter, Principal's message, Academics, Facilities, Faculty directory, Fee structure, and Contact map.
  - Multi-language preview switch supporting English, Hindi, and Bengali.
  - Draft, preview, and scheduled publishing states with immutable version snapshots (`cms_page_versions`) and 1-click rollback.
  - Mandatory Public Disclosure builder compliant with CBSE Appendix IX.
- **Accessible Media Library on Cloudflare R2**:
  - Mandatory descriptive alt-text enforced for WCAG AA compliance and child protection.
  - Gallery albums with event tagging and DPDP photo consent indicators.
- **DPDP-Safe Public Notice Board & Circulars**:
  - Public news, announcements, circulars, and board distinction toppers with verified parental consent checks (`cms_news_events`).

### Online Admission Portal & Multi-Step Wizard
- **Public Applicant Journey (`apps/api/src/routes/online_admissions.ts`, `apps/web/src/pages/OnlineAdmissionPortal.tsx`)**:
  - 6-step guided wizard: Target class & seat availability, Candidate and parent details with sibling detection, Document uploads with file-type checks, Quota/category selection (General, OBC, SC/ST, RTE/EWS 25% quota) and proximity distance calculator, Legal undertaking with electronic signature, Application fee payment receipt slip.
  - Automatic sequence generation of official application numbers (`APP-YYYY-SEQ`).
  - Online application tracking console by Application Number + DOB with interactive 5-stage timeline.
- **Entrance Assessment Slot Booking & Pure-JS Admit Card (`@edugex/pdf/admission-admit-card`)**:
  - Self-service slot reservation for entrance tests and parent interviews.
  - Vector PDF Admit Card / Hall Ticket with candidate particulars, time slot, venue instructions, and invigilator signature boxes.

### Admissions CRM & Merit List Engine
- **Mathematical Merit Engine (`packages/shared/admissions_crm_engine`)**:
  - NEP 2020 age eligibility calculator (`validateClassAgeEligibility`) evaluating candidate birth dates against grade levels as of statutory cutoff dates.
  - Weighted composite scoring (written test, interview, sibling points, staff ward bonus, proximity scoring).
  - Statutory 25% RTE/EWS quota seat allocation prioritized first, followed by open merit ranking with deterministic tie-breaking.
  - Automated waitlist ranking and vacant seat promotion engine (`promoteWaitlistApplicants`).
  - Heuristic lead conversion probability model (`calculateLeadConversionProbability`).
- **Admissions Management Console (`apps/web/src/pages/EnquiryCrm.tsx`)**:
  - Kanban pipeline across 5 stages (`New`, `Contacted`, `Campus Tour Booked`, `Application Started`, `Enrolled`) with conversion probability badges.
  - Document verification desk with approve/reject controls and inline notes.
  - Merit List & Quota Studio with 1-click offer generation and seat lock expiration timers.
  - 1-click convert admitted candidate to official student record with automatic admission number generation and class section allocation.
- **Pure-JS Vector PDF Documents (`@edugex/pdf`)**:
  - `admission-application-summary.ts`: Official application dossier with applicant photo box, parent undertaking, document verification checklist, and tear-off receipt slip.
  - `admission-offer-letter.ts`: Formal admission offer letter with seat lock expiry countdown, fee schedule, and parent acceptance tear-off slip.

---

## [Phase 10.0.0] — 2026-11-14

### Automated Timetable Engine & Constraint Solver
- **Deterministic Backtracking Solver (`packages/shared/src/timetable_solver_engine.ts`)**:
  - Most Constrained Variable (MRV) heuristic with Forward Checking for slot assignments.
  - Hard constraint enforcement: strict no-faculty-double-booking, no-room-overlap, consecutive double-period science/computer laboratory blocks, teacher unavailability windows, and fixed school assembly/recess periods.
  - Soft penalty optimization: even subject distribution across week days, morning scheduling preference for rigorous STEM subjects, and minimization of idle teacher gap periods.
  - Execution run logging with execution telemetry (`executionTimeMs`, `slotsFilled`, `hardConstraintViolations: 0`, `softPenaltyScore`).
- **Fairness-Scored Teacher Substitution (`recommendSubstitutes`)**:
  - Automated ranking of available faculty during teacher leaves based on daily period caps, subject match, weekly period workload, and historical substitution duty equity score.
  - 1-click substitute allocation with automated honorarium tracking (`teacher_substitution_records`).
- **Pure-JS Vector Class Timetable PDF (`packages/pdf/src/class-timetable-grid.ts`)**:
  - A4 Landscape weekly grid with subject titles, faculty initials, room locations, and principal signature block.
- **Master Timetable Web Console (`apps/web/src/pages/TimetableAdvanced.tsx`)**:
  - 5-day × 6-period interactive master schedule grid with lab block indicators and section selector.
  - Solver telemetry dashboard and substitution duty register modal.

### Examination Scheduling, Seating & Bundle Logistics
- **Date-Sheet Generator & Elective Clash Check (`packages/shared/src/exam_scheduling_engine.ts`)**:
  - Automatic elective conflict matrix detector checking candidate subject enrollment against time slots.
  - Prep gap-day calculation between heavy examination papers.
- **Anti-Collusion Mixed-Class Seating Planner (`generateMixedClassSeating`)**:
  - Bipartite alternating bench seat allocator (Left seat: Class A, Right seat: Class B) across multiple examination halls to eliminate academic dishonesty.
- **Invigilation Duty Roster Generator (`generateInvigilationRoster`)**:
  - Conflict-free duty distribution ensuring subject teachers are never assigned to invigilate their own subject's exam room.
  - Balanced duty count distribution with per-session honorarium accounting.
- **Pure-JS Room Door Slip & Seating Chart PDF (`packages/pdf/src/exam-seating-chart.ts`)**:
  - Room door slip detailing bench layout, roll numbers, candidate names, invigilator assignments, and sign-off table.
- **Tamper-Evident Question Paper Bundle Custody Desk (`apps/api/src/routes/exam_logistics.ts`)**:
  - Barcode security seal codes, question paper count verification, and real-time custody progression (`sealed_vault` -> `dispatched_to_hall` -> `opened_in_room` -> `answers_collected` -> `returned_to_strongroom`).
- **Examination Logistics Web Console (`apps/web/src/pages/ExamLogistics.tsx`)**:
  - 3 tabs: Date-Sheets & Clash Check, Mixed-Class Seating Plan with instant PDF download, and Invigilation & Bundle Custody.

### Library Depth, Canteen POS & Uniform Store
- **Individual Book Copy Accessioning & Barcode Circulation (`apps/api/src/routes/library_depth.ts`)**:
  - Granular copy-level accessioning (`library_book_copies`) with individual barcode scanning.
  - Mathematical overdue fine calculator with institutional loan periods (14 days), grace days (2 days), and daily penal rates.
  - Multi-tier book physical condition tracking (`mint`, `good`, `worn`, `damaged`).
- **Digital Library & Extracurricular Reading Challenge**:
  - Class-gated NCERT and digital e-book repository (`library_digital_assets`).
  - Student reading milestone tracker and annual reading challenge leaderboard with tier badges (`Bronze`, `Silver`, `Gold`, `Platinum`).
- **Canteen POS & Student Prepaid Meal Wallets (`apps/api/src/routes/canteen_pos.ts`)**:
  - Indian allergen screening engine (`screenCanteenOrderAllergens`) cross-referencing ordered menu items against student medical records with prominent UI warning banners.
  - Student prepaid smart wallets (`canteen_wallets`) with parental daily spend caps and transaction ledger.
  - School store uniform and book kit inventory tracking with low-stock reorder thresholds.
- **Library & Canteen Web Console (`apps/web/src/pages/LibraryCanteenDepth.tsx`)**:
  - 4 tabs: Accession Desk with barcode return, Digital Assets & Reading Leaderboard, Canteen POS with allergen screening, and Uniform Store Inventory.

---

## [Phase 6.0.0] — 2026-11-14

### Enterprise Integrations, SSO, Workflows, DPDP Act 2023 & Launch Readiness
- **Enterprise Single Sign-On (SSO)**:
  - OpenID Connect (OIDC) integration for Google Workspace for Education and Microsoft Entra ID (`sso_configurations`).
  - Automated claims parsing and institutional role mapping (`mapSsoClaimsToRole`) binding institutional email domain (`@heritage.edu.in`) and security groups to Edugex roles.
- **WhatsApp Cloud API & Indian DLT Telecom Compliance**:
  - Registered TRAI/DLT approved sender headers (`HRTGED`) and templates (`dlt_templates`) with strict parameter placeholder validation (`formatDltMessage`).
  - WhatsApp Business Cloud API integration with outbound notification dispatch audit logs (`outbound_notification_logs`) tracking provider message IDs, status, retry counts, and per-message cost in paise.
  - Granular notification preferences per user with quiet-hours policy enforcement (`21:30 - 06:30`) and multi-channel toggles.
- **Multi-Level Approval Workflows & Custom Forms Studio**:
  - Dynamic multi-stage approval engine (`approval_workflows`, `approval_workflow_requests`) with threshold auto-escalation (`evaluateWorkflowStep` auto-escalates purchase requests > ₹50,000 to the Principal).
  - Complete immutable audit trail modal for step-by-step approval history with reviewer timestamps and comments.
  - No-code custom form schema engine (`custom_form_schemas`) supporting parent undertakings, e-signatures, and dynamic field types.
- **Event-Driven Automation Rules**:
  - Automation rule engine (`automation_rules`, `automation_rule_logs`) executing statutory institutional policies:
    - 3-day consecutive unexcused absence triggering automated WhatsApp dispatch to parents and counselor flag.
    - 15-day overdue fee reminder triggering DLT SMS and late fine calculation.
    - Low store inventory triggers notifying procurement officers.
- **India DPDP Act 2023 Compliance & Data Principal Rights (DSAR)**:
  - Section 9 compliant Verifiable Parental Consent register (`dpdp_consent_register`) with granular purpose toggles and SHA-256 tamper-proof audit fingerprints (`generateConsentAuditProof`).
  - One-click consent revocation with real-time PII scrubbing (`filterStudentRecordByConsent`).
  - Statutory Data Principal Rights Desk (`dpdp_principal_requests`) with real-time 30-day statutory SLA countdown (`calculateDpdpSlaDeadline`).
  - CERT-In / Data Protection Board compliant breach notification register (`dpdp_breach_register`).
- **Campus Hardware Device API & Public Verification**:
  - SHA-256 hashed API key authentication for on-premise turnstiles, biometric attendance clocks, and bus GPS units (`hardware_devices`).
  - Public unauthenticated certificate verification endpoint (`/api/public/verify/:certId`) with QR payload generator and SHA-256 verification hash.
- **Pure-JS Vector PDF Generators (`@edugex/pdf`)**:
  - `dpdp-data-dossier.ts`: Statutory Data Principal Access Request (DSAR) personal data export dossier with Section 11 compliance declaration and itemized data tables.
  - `digilocker-certificate.ts`: DigiLocker-ready institutional certificate with intricate security border, verification QR block, and digital signature metadata.
- **Web UI Consoles (`apps/web`)**:
  - `/system/workflows`: Multi-level approval inbox, custom form schemas, and automation rule engine with execution simulation.
  - `/system/integrations`: Google/Microsoft SSO cards, Indian DLT & WhatsApp dispatch simulator, hardware device registry, and scoped API keys manager.
  - `/compliance/dpdp`: Parental consent register with 1-click revoke, DSAR request desk with 30-day SLA countdown, 1-click DSAR PDF export, and CERT-In breach register.
- **Mobile Progressive Web Application (PWA)**:
  - Mobile PWA manifest (`apps/web/public/manifest.json`) with standalone display mode, institutional color tokens (`#14213D`, `#F7F4EE`), and high-resolution icons.
  - Mounted PWA link headers in `apps/web/index.html`.







