# Exam Cell Operational Runbook & Checklist

**EduGex Enterprise School ERP — Exam Results & Tabulation Broadsheet Runbook**  
*Document Version: 1.0.0 | Academic Year: 2025–2026*

---

## 1. Timeline & Phased Checklist

### 1.1 T-7 Days: Roster & Assessment Structure Freeze
- [ ] **Roster Finalization**: Verify all student enrollments, roll numbers, and section assignments in the Academic module.
- [ ] **Assessment Schedule Audit**: Confirm all exam components (Theory, Practical, Internal Assessment, Portfolio) are mapped under the target Exam Schedule.
- [ ] **Max Marks Validation**: Ensure minimum passing marks and component-level maximum marks strictly match board guidelines (CBSE / ICSE / State Board).
- [ ] **Special Code Policy Briefing**: Remind subject evaluators of standard special codes:
  - `AB`: Absent (0 marks counted; subject marked failed/absent).
  - `ML`: Medical Leave (subject marked exempted with medical flag; re-test or normalized average applied).
  - `EX`: Exempted (e.g., CWSN / Special Needs exemption).
  - `WH`: Withheld (disciplinary / under inquiry).

---

### 1.2 T-3 Days: Marks Capture & Offline CSV Ingestion
- [ ] **Teacher Portal Direct Entry**: Class teachers and subject masters record marks directly via the Teaching workspace.
- [ ] **Offline CSV Bulk Upload**: For large cohort evaluation:
  1. Download the pre-filled CSV roster template from `/results` (`marks/upload-template`).
  2. Enter marks in the designated column without modifying student admission numbers.
  3. Upload CSV into the **Marks Capture & CSV Upload** tab.
  4. Review the **Validation Preview Ledger** (confirming zero row mismatches, valid marks range, and detected special codes).
  5. Click **Commit Marks to Database**.

---

### 1.3 T-1 Day: Exam Cell Readiness Matrix & Anomaly Detection
- [ ] **Readiness Matrix Audit**: Open `/results` → **Result Generator & Readiness** tab.
- [ ] **Zero-Missing Policy**: Ensure every Class × Subject schedule displays `COMPLETE` (`100% entered`). The 1-Click Generator is intentionally gated until all expected marks are accounted for.
- [ ] **Anomaly Detection**: Scan for statistical anomalies:
  - Any score exceeding component `maxMarks`.
  - Negative values or malformed non-numeric characters outside approved special codes.
  - Unusual variance in internal assessment versus external theory papers.

---

### 1.4 Result Day: 1-Click Generation & Review
- [ ] **Execute Calculation Engine**: Click **Generate Results (1-Click)**. The calculation engine processes:
  - Aggregate scores, component weights, and percentages.
  - CBSE 9-Point Scale grading (`A1`, `A2`, `B1`, `B2`, `C1`, `C2`, `D`, `E1`, `E2`).
  - Grace Marks Rules: Up to 5 aggregate marks across max 2 failed subjects if passing threshold is met.
  - Compartment Classification: Students failing up to 2 subjects placed in `compartment`.
  - Minimum Attendance Policy: Flagging students below the 75% attendance threshold.
  - Fee Clearance Hold: Flagging students with overdue ledger balances (`feeHold = true`).
  - Class and Section Ranks: Standard competition (`1, 2, 2, 4`) and Dense ranking (`1, 2, 2, 3`).
- [ ] **Audit Draft Run**: Generated run is created in `draft` mode. Review summary metrics: Total Students, Passed, Compartments, Failures, and Top Performers.

---

### 1.5 Tabulation Broadsheet Review & Ledger Verification
- [ ] **Broadsheet Ledger**: Inspect the full grade ledger on screen with real-time student search and status filters (`Pass`, `Grace`, `Compartment`, `Fail`, `Withheld`).
- [ ] **Print Broadsheet (A4 Landscape / A3)**: Export the pure-JS vector PDF broadsheet (`/api/results/print/broadsheet-pdf`). Verify:
  - School header, academic session, class and section identifiers.
  - Columnar subject breakdowns with marks and grades.
  - Grand total, percentage, division, and rank.
  - Watermark: Displays `DRAFT` during review; watermark is automatically removed upon approval.

---

### 1.6 Sign-off & One-Click Publishing
- [ ] **Principal Sign-Off**: Principal / Vice Principal reviews the generated broadsheet and clicks **Approve Results**. The run moves from `draft` to `approved`.
- [ ] **Publish to Portals**: Click **Publish to Portals**.
  - Student and Parent mobile apps & web portals instantly reflect results.
  - For students under `feeHold`, overall status shows `WITHHELD` with an administrative clearance banner.
  - Automated SMS/WhatsApp notifications are enqueued to parents.

---

### 1.7 Print Operations & Distribution
- [ ] **Laser-Printable Report Cards**: Batch print or individually download report cards (`/api/results/print/report-card-pdf/:studentId`).
- [ ] **Topper Certificates**: Print academic merit certificates for ranks 1, 2, and 3 (`/api/results/print/topper-certificate-pdf/:studentId`).

---

### 1.8 Post-Result Services: Re-Evaluation Workflow
- [ ] **Recheck Logging**: When a parent/student formally applies for re-totalling or answer script verification, record the case under **Re-Evaluations & Discrepancies**.
- [ ] **Evaluation Cell Action**: Exam Cell re-evaluates the paper and either updates the score (which records in `exam_recheck_requests` and triggers a recalculation run) or marks the request rejected.
- [ ] **Audit Trail**: Every adjustment is permanently recorded with the staff ID, timestamp, old marks, and new marks.

