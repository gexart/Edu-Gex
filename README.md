# Edugex — Institutional Multi-Tenant School ERP (Phase 3)

Edugex is an institutional-grade, multi-tenant School ERP engineered specifically for Indian schools (CBSE, ICSE, and State Boards), deployed entirely serverless on Cloudflare's edge platform.

Designed with an editorial, ledger-like aesthetic—clean hairline borders, warm parchment tones, restrained serif headers, and tabular numerics—it departs completely from generic SaaS templates to deliver a calm, authoritative institutional experience.

---

## Architecture & Technology Stack

The platform is designed to deploy **entirely on Cloudflare**:

- **Backend**: [Hono](https://hono.dev/) TypeScript running on **Cloudflare Workers** (`apps/api`).
- **Database**: **Cloudflare D1** (distributed SQLite) managed via **Drizzle ORM** with versioned migrations (`apps/api/d1/migrations`).
- **Cache & Sessions**: **Cloudflare KV** (`KV_SESSIONS`) for fast edge session lookups, rate limiting, and replay prevention.
- **File Storage**: **Cloudflare R2** (`R2_STORAGE`) for student photos, homework attachments, study materials, and KYC/academic document uploads via streaming endpoints.
- **PDF Generation**: `@edugex/pdf` pure-JS PDF generation using `pdf-lib` running directly inside Cloudflare Workers without requiring headless browser infrastructure.
- **Frontend**: **React 19**, **Vite**, **TypeScript**, **TanStack Router**, **TanStack Query**, and **TanStack Table** served directly through **Cloudflare Workers Static Assets** (`apps/web`).
- **Shared Contracts**: `@edugex/shared` (`packages/shared`) contains isomorphic Zod schemas, CBSE grading engine, timetable clash detector, and TypeScript types shared between API and frontend.
- **Design System**: `@edugex/ui` (`packages/ui`) implementing strict institutional design tokens, typography, and reusable primitives.

```
edugex/
├── apps/
│   ├── api/             # Cloudflare Workers Hono API + D1 ORM + R2 + KV + PDF
│   │   ├── d1/          # SQL migrations (0001_initial.sql, 0002_phase2.sql)
│   │   └── src/         # Routes, Attendance, Timetable, Exams, Comms, Library
│   └── web/             # React 19 + TanStack Router/Query + Vite SPA
│       └── src/         # Ledger shell, Attendance, Exams, Timetable, Portals
├── packages/
│   ├── pdf/             # Pure-JS pdf-lib engine (Report Card, Admit Card)
│   ├── shared/          # Shared Zod schemas, CBSE grading, timetable clash checks
│   └── ui/              # Institutional tokens, Button, DataTable, Modal, StatBlock
├── README.md
└── CHANGELOG.md
```

---

## Design System & Typography

- **Headings**: *Newsreader* serif (`@fontsource/newsreader`)
- **Body & Controls**: *IBM Plex Sans* (`@fontsource/ibm-plex-sans`)
- **Numerics & IDs**: *IBM Plex Mono* (`@fontsource/ibm-plex-mono`) with `tabular-nums`
- **Institutional Palette**:
  - `paper`: `#F7F4EE`
  - `surface`: `#FFFFFF`
  - `ink`: `#14213D`
  - `muted-ink`: `#5B6475`
  - `hairline`: `#E3DED3`
  - `brass`: `#A8771E` (institutional accent)
  - `oxblood`: `#8C2F39` (destructive / errors)
  - `forest`: `#2F6B4F` (affirmative / attendance)
- **Living Styleguide**: Accessible inside the application at `/design`.

---

## Phase 2 Feature Deliverables

### 1. Attendance & Leave Management (`/attendance`)
- **Daily Classroom Roll Call**:
  - "Mark All Present" rapid entry with click-to-toggle status exceptions (`Present`, `Absent`, `Late`, `Half Day`, `Medical Leave`).
  - Period-wise attendance support.
  - Monthly register matrix showing day-by-day attendance codes with cumulative percentage calculations.
  - CBSE 75% minimum threshold rule enforcement with an automatic Defaulters alert flagging students at risk.
- **Faculty & Staff Attendance**:
  - Daily faculty clock-in recording.
  - Leave balances tracking Casual Leave (CL), Sick Leave (SL), and Earned Leave (EL).
  - Online parent leave application submission with administrative approval / rejection workflow.

### 2. Timetable & Scheduling (`/timetable`)
- **Master Period Structure**:
  - Configurable 8 standard periods, morning assembly bell, and recess interval with custom start/end timings.
- **Weekly Schedule Matrix**:
  - Grid view by Class/Section and by Teacher.
  - Conflict & clash detection preventing teacher double-booking and room double-booking.
  - Substitute teacher assignment workflow with reason logs and audit trail.
  - Print-ready weekly timetable grid stylesheet.

### 3. Examinations, Grading & Pure-JS PDF Generation (`/exams`)
- **Assessment Structure**:
  - Terms, weightages, and subject-wise examination schedules.
- **Spreadsheet Marks Entry**:
  - High-efficiency tabular marks entry with keyboard `Enter` (next row) and `Tab` (next cell) navigation.
  - Automated locking upon completion to protect integrity.
  - Formal Unlock Request modal requiring audit justification and administrative approval.
- **CBSE 9-Point Grading Scale Engine**:
  - Automatic calculation of CBSE grades (`A1`, `A2`, `B1`, `B2`, `C1`, `C2`, `D`, `E1`, `E2`) and grade points (`10.0` down to `0.0`).
  - Cumulative Grade Point Average (CGPA) computation with best-of-N rules and compartment/essential repeat rules.
- **Pure-JS PDF Engines (`@edugex/pdf`)**:
  - Cloudflare Worker-native PDF generation using `pdf-lib` without external headless browser dependencies.
  - **A4 Institutional Report Card PDF**: Full letterhead, student particulars, tabular scholastic evaluation, co-scholastic grades, teacher remarks, and dual signature blocks.
  - **Admit Card / Hall Ticket PDF**: Candidate photo box, examination timetable schedule, desk/room allocation, candidate instructions, and principal signature block.
- **Automated Seating Plan**:
  - Interleaved exam seating plan algorithm separating adjacent students from the same section to maintain exam integrity.
- **Executive Result Analytics**:
  - Principal dashboard analyzing subject pass percentages, class averages, and grade distributions.

### 4. Teaching Tools & Coursework (`/teaching`)
- **Syllabus & Lesson Plan Tracker**:
  - Chapter and topic-level curriculum progress tracking comparing planned periods vs completed periods.
  - Visual completion progress bars per subject and section.
- **Homework & Digital Assignments**:
  - Assignment creation with due dates, maximum scores, and instructions.
  - Student online solution submission with text responses and document link attachments.
  - Teacher grading and evaluative feedback interface.
- **Study Materials Repository**:
  - Access to downloadable revision notes, NCERT solutions, chapter summaries, and presentation decks categorized by class and subject.

### 5. Institutional Communication & Collaboration (`/communication`)
- **Targeted Notice Board**:
  - Circulars with audience targeting (Whole School, Class-specific, Faculty-only) and priority levels (`Normal`, `Important`, `Urgent`).
  - Per-user read receipt tracking with visual read counters.
- **Calendar & Events**:
  - School event management with RSVP tracking (`Attending`, `Declined`, `Tentative`).
- **Parent-Teacher Meeting (PTM)**:
  - Slot booking for parents with in-person / video meeting modes.
- **Secure Messaging Threads**:
  - Contextual direct parent-teacher chat channels linked to student records.

### 6. Library Catalog & Conduct Registry (`/library`, `/conduct`)
- **Library Circulation Desk**:
  - Searchable accession book catalog tracking ISBN, authors, available copies, and rack locations.
  - Member book checkout and return desk with automated ₹2/day overdue fine calculation.
- **Student Conduct & Wellbeing**:
  - Formal logging of co-curricular honors, Olympiad medals, and pastoral/disciplinary incidents with severity ratings.

### 7. Specialized Persona Portals (`/`)
- **Faculty Portal**:
  - Daily teaching schedule widget showing Periods 1 to 8 with bell timings and room allocations.
  - Urgent alerts for pending classroom attendance marking and open exam marks entry windows.
  - Active homework evaluation queue and class teacher roster.
- **Parent & Guardian Portal**:
  - Multi-child switcher allowing parents with multiple enrolled pupils to seamlessly switch between children.
  - Real-time today attendance status pill and overall attendance ratio gauge with CBSE eligibility check.
  - Active homework due dates, PTM slot booking details, and Term 1 examination result breakdown.
  - One-click download of the official Term 1 Report Card (PDF).
  - Live interactive fee ledger card with outstanding dues, "Pay via Razorpay / UPI" online checkout modal, and downloadable pure-JS payment receipt PDFs.
- **Student Portal**:
  - Personalized daily period timetable with bell timings and teacher allocations.
  - Coursework submission modal allowing students to submit homework solutions and document links.
  - Direct downloads for class study materials, exam Admit Cards, and Term Report Cards.

### 8. Phase 3 Deliverables: Financials, Payroll, Facilities & Assets
- **Fee Management & POS Counter Desk (`/fees`)**:
  - POS collection desk with instant student lookup, dues breakdown, multi-mode collection (Cash/UPI/Net Banking/Card/Cheque).
  - Atomic sequential receipt numbering (`REC-YYYY-XXXXX`) and instant pure-JS vector PDF receipt download.
  - Dues & Defaulters aging ledger with status badges (`PENDING`, `PARTIAL`, `PAID`).
  - Fee heads, class fee structures, installment schedules, and concession waivers (RTE 25%, Sibling 10%, Merit 20%).
- **Double-Entry Bookkeeping & General Journal (`/accounts`)**:
  - Complete chart of accounts adhering to educational accounting standards with live net balances.
  - Chronological general journal voucher book with strict invariant check `assertJournalBalanced(sum(debits) === sum(credits))`.
  - Financial statements: Trial Balance matrix (balanced audit badge), Income & Expenditure (operating surplus/deficit), and Balance Sheet.
  - Vendor purchase bills with categorization and departmental budget variance monitoring.
- **Staff Payroll & Statutory Compliance (`/payroll`)**:
  - Configurable salary structures: Basic, DA, HRA, Allowances, PF 12%, ESI 0.75%, PT ₹200, and TDS.
  - Monthly attendance-linked pro-rata payroll run generator with `Draft` → `Approved` → `Disbursed` workflow.
  - Automated balanced multi-line general ledger posting upon salary disbursement.
  - Pure-JS PDF payslips with institutional letterhead and one-click Bank Advice CSV export for bulk NEFT processing.
- **Transport Fleet & Hostel Facilities (`/facilities`)**:
  - School bus fleet with RTO document compliance health tracking (Fitness, Insurance, PUC < 30-day alerts).
  - Bus routes and pickup/drop stops with morning/afternoon departure timings and student allocations.
  - Hostel residential blocks (Boys, Girls), room inventory, and active bed occupancy matrix.
  - Gate visitor logbook tracking visitor relationships, visited pupils, and in/out timestamps.
- **Inventory Store & Fixed Asset Register (`/inventory`)**:
  - Consumables store tracking apparel, textbooks, stationery, and lab consumables.
  - Reorder level alerts (`quantityOnHand <= reorderLevel`) and quick counter issue/sale with automated stock reduction.
  - Institutional fixed asset register with calculated straight-line depreciation and net book values.
- **Accounts Officer & Executive Dashboards (`/`)**:
  - Dedicated Accounts Officer desk with daily collections, mode split, pending dues, defaulters count, and recent receipts log.
  - Principal Executive overview with rollup financial health cards (collections, surplus, fleet compliance %, hostel occupancy %).

---

## Walkthrough Test Accounts & Verification

All accounts are created with password: `Password@123`

| Role | Email | Access Scope |
| :--- | :--- | :--- |
| **Principal** | `principal@heritage.edu.in` | Executive institutional dashboard, staff, academics, audit logs, financial rollup, result analytics |
| **Accounts Officer** | `accounts@heritage.edu.in` | Counter POS desk, fee dues ledger, trial balance, journal entries, monthly payroll, vendor bills |
| **Teacher** | `teacher@heritage.edu.in` | Class teacher roster (10-A), timetable schedule, marks entry, homework grading |
| **Parent** | `parent@heritage.edu.in` | Multi-child switcher (Aarav & Diya), attendance status, online fee payment, report card PDF |
| **Student** | `student@heritage.edu.in` | Personal timetable, homework submission modal, admit card & report card PDF |
| **Office Staff** | `office@heritage.edu.in` | Admissions intake, document verification, student enrollment, fee counter |
| **Super Admin** | `superadmin@edugex.com` | Platform-wide cross-tenant administration, school metrics, D1 database backups |

### Step-by-Step Click Walkthrough

1. **Accounts Officer Flow (`accounts@heritage.edu.in` / `Password@123`)**:
   - Log in and view the **Accounts Officer Desk** on Dashboard (`/`).
   - Notice today's collection summary, pending student dues, and pending purchase bills.
   - Click **"Counter POS Desk"** to navigate to `/fees`.
   - In the **Student Lookup** card, search or click **Aarav Sharma (Has Pending Dues)**.
   - Inspect outstanding quarterly installments and concessions.
   - Click **"Accept Payment"**, select payment mode (`Cash`, `UPI`, `Net Banking`, `Card`), and submit to issue atomic sequential receipt `REC-2026-XXXXX`.
   - Click **"Download PDF Receipt"** to view the pure-JS vector receipt.
   - Switch to **"Dues & Aging Ledger"** tab to view defaulters.
   - Navigate to `/accounts` and inspect the **Trial Balance matrix** (showing balanced status badge with debits === credits).
   - Click **"Post Journal Voucher"** to create a custom double-entry voucher with live balance validation.
   - Inspect **Income & Expenditure** (operating surplus) and **Balance Sheet** statements.
   - Navigate to `/payroll` to view monthly runs, approve runs, and disburse bank transfers with auto-journal postings.
   - Download the **Bank Advice CSV** and pure-JS **Staff Payslip PDFs**.
   - Navigate to `/facilities` to check transport fleet RTO document compliance (< 30-day alerts) and hostel bed occupancy.
   - Navigate to `/inventory` to check store supplies, reorder level alerts, and straight-line fixed asset depreciation.

2. **Parent Flow (`parent@heritage.edu.in` / `Password@123`)**:
   - Log in and view the **Parent & Guardian Portal** on Dashboard (`/`).
   - Use the **Multi-Child Switcher** at the top to toggle between *Aarav Sharma (Class 10-A)* and *Diya Sharma (Class 8-B)*.
   - View the selected child's **Today Attendance status pill** (`PRESENT`), **Attendance Percentage** (`93.3%`), and **CBSE Eligibility**.
   - Click **"Download Report Card (A4 PDF)"** to generate and open the official institutional letterhead Report Card PDF.
   - In the **Fee Demand & Online Payment** card, click **"Pay via Razorpay / UPI"** to open the checkout modal and simulate payment.
   - Instantly download the official PDF payment receipt from the payment history list.
   - Check the **PTM Meeting Slot** booked with teacher Vikramaditya Malhotra.

3. **Teacher Flow (`teacher@heritage.edu.in` / `Password@123`)**:
   - Log in and view the **Faculty Portal** on Dashboard (`/`).
   - Notice the **Attendance Pending** banner for Class 10-A and the **Term 1 Assessment Marks Entry** alert.
   - Click **"Mark Attendance"** to navigate to `/attendance`.
   - Click **"Mark All Present"**, toggle 1 student to `Absent`, and click **"Save Register"**.
   - Switch to the **"Monthly Matrix"** tab to view the day-by-day register and Defaulters alert (< 75%).
   - Switch to **"Leave Applications"** to view and approve parent leave applications.
   - Navigate to `/exams` to enter marks for Mathematics with `Enter`/`Tab` keyboard navigation.
   - Navigate to `/teaching` to track syllabus progress, create homework, and grade student submissions.

4. **Student Flow (`student@heritage.edu.in` / `Password@123`)**:
   - Log in and view the **Student Academic Portal** on Dashboard (`/`).
   - View **Today's Class Timetable** with periods 1 through 8, timings, and faculty names.
   - Click **"Admit Card (PDF)"** to download the official examination Hall Ticket with schedule and instructions.
   - In the **Homework & Coursework** section, click **"Submit Solution"** on an active homework assignment, enter notes / document link, and submit.
   - Browse and download class resources in **Study Materials & Notes**.

5. **Principal Flow (`principal@heritage.edu.in` / `Password@123`)**:
   - Log in and view the **Executive Overview** on Dashboard (`/`).
   - Review executive KPIs: Total Strength, Faculty, Fee Collections vs Dues, Operating Surplus, Fleet Compliance %, and Hostel Occupancy %.
   - Navigate to `/exams` and open the **"Result Analysis"** tab to inspect class averages, pass rates, and subject distributions.
   - Open the **"Automated Seating Plan"** tab to view the interleaved exam room seating chart.
   - Navigate to `/communication` to review circulars with read receipt counters, manage events, and view PTM schedules.
   - Navigate to `/library` to search the book catalog and manage issues/returns with overdue fine calculations.
   - Navigate to `/conduct` to log student achievements, Olympiad honors, and pastoral incident records.
   - **Office Staff**: Pending admissions, incomplete documentation, verification queue.
   - **Teacher**: Assigned class teacher roster, allocated subjects, and student lists.
   - **Parent / Student**: Ward information cards, academic status, and institutional circulars.

9. **Global Command Palette (`⌘K` / `Ctrl+K`)**:
   - Edge search across students, staff, guardians, and system navigation.

---

## Local Development Setup

### 1. Prerequisites
- **Node.js**: `v22+`
- **pnpm**: `v10+` or `v11+`
- **Cloudflare Wrangler CLI**: Installed via devDependencies (`npx wrangler`)

### 2. Installation
```bash
# Clone the repository
git clone <repository-url>
cd edugex

# Install all monorepo dependencies
pnpm install
```

### 3. Initialize Local Cloudflare D1 Database
Apply the versioned D1 migrations locally:
```bash
cd apps/api
npx wrangler d1 migrations apply edugex-db --local
```

### 4. Run Development Servers
In two separate terminals:

**Terminal 1 — API Worker (Cloudflare Workers + Local D1/KV/R2 Simulation):**
```bash
cd apps/api
pnpm dev
# API listening on http://127.0.0.1:8787
```

**Terminal 2 — Frontend Application:**
```bash
cd apps/web
pnpm dev
# Web app listening on http://localhost:5173 (proxies /api to :8787)
```

### 5. Seed Realistic Demo Data
With the API worker running, trigger the seed script to populate realistic Indian institutional data:
```bash
curl -X POST http://127.0.0.1:8787/api/seed
```
This seeds:
- **1 Institution**: The Heritage Academy (CBSE Affiliation #CBSE/AFF/2026/849201)
- **3 Academic Years**: 2024–2025, 2025–2026 (Current), 2026–2027
- **4 School Houses**: Ganga, Yamuna, Kaveri, Narmada
- **12 Classes & 24 Sections**: Classes 1 through 12, Sections A & B
- **40 Faculty Members**: Principal, Vice Principal, HODs, TGTs, PRTs, Support Staff
- **385+ Enrolled Students**: Detailed profiles, roll numbers, medical records, blood groups
- **385+ Guardian Profiles**: Primary contacts, addresses, occupations
- **Admissions Pipeline**: 25 active enquiries and 10 detailed applications

---

## Seed Credentials

All accounts are created with password: `Password@123`

| Role | Email | Access Scope |
| :--- | :--- | :--- |
| **Super Admin** | `superadmin@edugex.com` | Platform-wide cross-tenant administration, impersonation |
| **Principal** | `principal@heritage.edu.in` | Executive institutional dashboard, staff, academics, audit logs |
| **Vice Principal** | `viceprincipal@heritage.edu.in` | Academic operations, faculty assignments, certificates |
| **Accounts Officer** | `accounts@heritage.edu.in` | Fee configuration and accounts dashboard |
| **Office Staff** | `office@heritage.edu.in` | Admissions intake, document verification, student enrollment |
| **Teacher** | `teacher@heritage.edu.in` | Class teacher roster, assigned subjects |
| **Student** | `student@heritage.edu.in` | Personal academic card, school calendar |
| **Parent** | `parent@heritage.edu.in` | Ward overview, attendance and report cards |

---

## Cloudflare Staging & Production Deployment Guide

Edugex deploys to Cloudflare as a unified Worker serving both the Hono API and the pre-built React static assets.

### 1. Cloudflare Resource Provisioning

Run these commands using your Cloudflare account credentials:

```bash
# 1. Create Cloudflare D1 Database
npx wrangler d1 create edugex-d1-staging
# Note down the database_id from output and update apps/api/wrangler.toml [env.staging.d1_databases]

# 2. Create Cloudflare KV Namespace for Sessions
npx wrangler kv:namespace create KV_SESSIONS --env staging
# Note down the id and update apps/api/wrangler.toml [env.staging.kv_namespaces]

# 3. Create Cloudflare R2 Bucket for File Storage
npx wrangler r2 bucket create edugex-storage-staging
```

### 2. Apply Migrations to Remote D1
```bash
cd apps/api
npx wrangler d1 migrations apply edugex-d1-staging --remote --env staging
```

### 3. Set Cloudflare Secrets
Configure production secrets via Wrangler:
```bash
# Set CSRF Secret Key (32+ random characters)
npx wrangler secret put CSRF_SECRET --env staging
```

### 4. Build and Deploy
```bash
# Build frontend static assets
pnpm --filter @edugex/web build

# Deploy Cloudflare Worker with embedded static assets
cd apps/api
pnpm deploy:staging
```

The app will be live at `https://staging.edugex.com` or your assigned `*.workers.dev` subdomain.

---

## Verification & Testing

Run the automated test suite across all packages:
```bash
# Run unit tests (RBAC middleware, admissions numbering, CSV parsing)
pnpm test

# Run strict TypeScript validation
pnpm typecheck

# Run production build
pnpm build
```

