import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Upload,
  Download,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Textarea,
  Field,
} from '@edugex/ui';
import { api } from '../lib/api';

interface CsvRowError {
  field: string;
  message: string;
}

interface CsvErrorRow {
  rowNumber: number;
  data: Record<string, string>;
  errors: CsvRowError[];
}

interface CsvValidationResponse {
  validCount: number;
  errorCount: number;
  totalRows: number;
  previewRows: Array<Record<string, unknown>>;
  errorRows: CsvErrorRow[];
}

const SAMPLE_STUDENT_CSV = `admissionNo,rollNo,firstName,lastName,dob,gender,className,sectionName,fatherName,guardianPhone,guardianEmail,addressLine,city,pincode,bloodGroup
THA/2025/0901,1,Aarush,Malhotra,2014-06-12,male,Class 5,A,Sunil Malhotra,9812345678,sunil@example.com,Flat 401 Green View,New Delhi,110022,B+
THA/2025/0902,2,Tanvi,Saxena,2014-08-22,female,Class 5,A,Anand Saxena,9876543210,anand@example.com,House 22 Sector 4,New Delhi,110022,O+
THA/2025/0903,3,Dev,Bhatnagar,2014-11-05,male,Class 5,B,Pawan Bhatnagar,9823456789,,Plot 15 Mayur Vihar,New Delhi,110091,A+`;

export function ImportExport() {
  const qc = useQueryClient();

  const [csvText, setCsvText] = useState(SAMPLE_STUDENT_CSV);
  const [validationResult, setValidationResult] = useState<CsvValidationResponse | null>(null);
  const [validating, setValidating] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [commitSummary, setCommitSummary] = useState<number | null>(null);

  // Validate CSV
  const handleValidate = async () => {
    setValidating(true);
    setCommitSummary(null);
    try {
      const res = await api.post<CsvValidationResponse>('/api/import-export/students/validate', {
        csvContent: csvText,
      });
      setValidationResult(res);
    } catch (err) {
      console.error(err);
    } finally {
      setValidating(false);
    }
  };

  // Commit valid rows
  const handleCommit = async () => {
    if (!validationResult || !validationResult.previewRows) return;
    setCommitting(true);
    try {
      const res = await api.post<{ insertedCount: number }>('/api/import-export/students/commit', {
        rows: validationResult.previewRows,
      });
      setCommitSummary(res.insertedCount);
      setValidationResult(null);
      await qc.invalidateQueries({ queryKey: ['students'] });
    } catch (err) {
      console.error(err);
    } finally {
      setCommitting(false);
    }
  };

  // Download error report CSV
  const handleDownloadErrors = () => {
    if (!validationResult?.errorRows) return;
    const headers = ['Row Number', 'Field', 'Error Message', 'Raw Data'];
    const lines = [headers.join(',')];

    validationResult.errorRows.forEach((r: CsvErrorRow) => {
      r.errors.forEach((e: CsvRowError) => {
        lines.push(`${r.rowNumber},"${e.field}","${e.message}","${JSON.stringify(r.data).replace(/"/g, '""')}"`);
      });
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'student_import_error_report.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bulk Data Management & CSV Processing"
        description="Batch data intake with two-stage preview-and-validate, downloadable error journals, and system exports."
      />

      {/* Export Section Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5 flex items-center justify-between">
          <div>
            <h3 className="font-serif font-medium text-base text-[var(--ink)]">Student Master Directory Export</h3>
            <p className="text-xs text-[var(--muted-ink)] mt-0.5">Complete ledger export of all active pupils and guardians</p>
          </div>
          <a href="/api/import-export/students/export" download>
            <Button variant="outline" size="sm">
              <Download className="w-4 h-4 mr-1.5" />
              Download CSV
            </Button>
          </a>
        </div>

        <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-5 flex items-center justify-between">
          <div>
            <h3 className="font-serif font-medium text-base text-[var(--ink)]">Faculty & Staff Register Export</h3>
            <p className="text-xs text-[var(--muted-ink)] mt-0.5">Official CSV export of employee codes, departments, and contacts</p>
          </div>
          <a href="/api/import-export/staff/export" download>
            <Button variant="outline" size="sm">
              <Download className="w-4 h-4 mr-1.5" />
              Download CSV
            </Button>
          </a>
        </div>
      </div>

      {/* Bulk Import Ledger Box */}
      <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-6 space-y-5">
        <div className="border-b border-[var(--hairline)] pb-3">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-[var(--brass)]" />
            <h3 className="font-serif font-medium text-lg text-[var(--ink)]">Student Bulk Intake Ledger</h3>
          </div>
          <p className="text-xs text-[var(--muted-ink)] mt-1">
            Stage 1 validates every row for mandatory fields, phone formats, and duplicate admission numbers before any database writes.
          </p>
        </div>

        {commitSummary !== null && (
          <div className="p-4 bg-[var(--forest-soft)] border border-[var(--forest)]/40 rounded-[var(--radius-sm)] text-xs text-[var(--forest)] font-medium flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-[var(--forest)]" />
            <span>
              Intake Committed Successfully! <strong>{commitSummary}</strong> student records and linked guardians were enrolled into D1.
            </span>
          </div>
        )}

        <Field id="csv-input" label="Paste CSV Raw Text (or use sample pre-filled below):">
          <Textarea
            id="csv-input"
            rows={7}
            className="font-mono text-xs leading-relaxed"
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
          />
        </Field>

        <div className="flex items-center justify-between pt-2">
          <Button variant="outline" size="sm" onClick={() => setCsvText(SAMPLE_STUDENT_CSV)}>
            Reset to Sample Template
          </Button>

          <Button variant="primary" loading={validating} onClick={handleValidate}>
            Stage 1: Preview & Validate Data
            <ArrowRight className="w-4 h-4 ml-1.5" />
          </Button>
        </div>

        {/* Validation Review Panel */}
        {validationResult && (
          <div className="mt-6 pt-6 border-t border-[var(--hairline)] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-serif font-medium text-base text-[var(--ink)]">Validation Verification Results</h4>
                <div className="flex items-center gap-3 mt-1 text-xs font-mono">
                  <span>Total Rows: {validationResult.totalRows}</span>
                  <span className="text-[var(--forest)] font-semibold">Valid: {validationResult.validCount}</span>
                  {validationResult.errorCount > 0 && (
                    <span className="text-[var(--oxblood)] font-semibold">Errors: {validationResult.errorCount}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {validationResult.errorCount > 0 && (
                  <Button variant="destructive" size="sm" onClick={handleDownloadErrors}>
                    <AlertTriangle className="w-3.5 h-3.5 mr-1" />
                    Download Error Report CSV
                  </Button>
                )}

                <Button
                  variant="primary"
                  size="sm"
                  disabled={validationResult.validCount === 0}
                  loading={committing}
                  onClick={handleCommit}
                  className="bg-[var(--forest)] border-[var(--forest)] text-white hover:opacity-90"
                >
                  Stage 2: Commit {validationResult.validCount} Valid Records
                </Button>
              </div>
            </div>

            {/* Error Preview Table if errors exist */}
            {validationResult.errorRows?.length > 0 && (
              <div className="p-3 bg-[var(--oxblood-soft)] border border-[var(--oxblood)]/40 rounded text-xs space-y-1.5">
                <span className="font-mono font-semibold text-[var(--oxblood)] block uppercase text-[10px]">
                  Validation Error Details (Rows with errors will be skipped):
                </span>
                {validationResult.errorRows.slice(0, 3).map((err: CsvErrorRow, idx: number) => (
                  <div key={idx} className="font-mono text-[11px] text-[var(--oxblood)]">
                    Row {err.rowNumber}: {err.errors.map((e: CsvRowError) => `${e.field} - ${e.message}`).join('; ')}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}