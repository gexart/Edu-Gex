import type { z } from 'zod';
import { studentImportRowSchema, staffImportRowSchema, type StudentImportRow, type StaffImportRow } from './people.ts';

export interface CsvValidationRowError {
  rowNumber: number;
  data: Record<string, string>;
  errors: { field: string; message: string }[];
}

export interface CsvValidationResult<T> {
  validRows: T[];
  errorRows: CsvValidationRowError[];
  totalRows: number;
}

/**
 * Robust CSV parser handling quotes, commas inside quotes, escaped quotes, and CRLF / LF line breaks.
 */
export function parseCsv(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (insideQuotes) {
      if (char === '"' && nextChar === '"') {
        currentField += '"';
        i++; // skip escaped quote
      } else if (char === '"') {
        insideQuotes = false;
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        insideQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (char === '\r') {
        // ignore CR if followed by LF
        if (nextChar === '\n') {
          i++;
        }
        currentRow.push(currentField.trim());
        if (currentRow.length > 0 && currentRow.some((c) => c !== '')) {
          lines.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else if (char === '\n') {
        currentRow.push(currentField.trim());
        if (currentRow.length > 0 && currentRow.some((c) => c !== '')) {
          lines.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else {
        currentField += char;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.length > 0 && currentRow.some((c) => c !== '')) {
      lines.push(currentRow);
    }
  }

  if (lines.length === 0) {
    return { headers: [], rows: [] };
  }

  const rawHeaders = lines[0] ?? [];
  const headers = rawHeaders.map((h) => h.trim());

  const rows: Record<string, string>[] = [];
  for (let r = 1; r < lines.length; r++) {
    const line = lines[r] ?? [];
    const rowObj: Record<string, string> = {};
    headers.forEach((header, index) => {
      rowObj[header] = line[index] ?? '';
    });
    rows.push(rowObj);
  }

  return { headers, rows };
}

/**
 * Validates parsed CSV rows against a Zod schema
 */
export function validateCsvRows<T>(
  rows: Record<string, string>[],
  schema: z.ZodType<T>
): CsvValidationResult<T> {
  const validRows: T[] = [];
  const errorRows: CsvValidationRowError[] = [];

  rows.forEach((row, idx) => {
    const rowNumber = idx + 2; // header is row 1
    const parseResult = schema.safeParse(row);

    if (parseResult.success) {
      validRows.push(parseResult.data);
    } else {
      const fieldErrors: { field: string; message: string }[] = [];
      const errorObj = parseResult.error;
      errorObj.issues.forEach((issue) => {
        fieldErrors.push({
          field: issue.path.join('.'),
          message: issue.message,
        });
      });
      errorRows.push({
        rowNumber,
        data: row,
        errors: fieldErrors,
      });
    }
  });

  return {
    validRows,
    errorRows,
    totalRows: rows.length,
  };
}

/**
 * Validates student CSV input
 */
export function validateStudentCsv(csvText: string): CsvValidationResult<StudentImportRow> {
  const { rows } = parseCsv(csvText);
  return validateCsvRows(rows, studentImportRowSchema);
}

/**
 * Validates staff CSV input
 */
export function validateStaffCsv(csvText: string): CsvValidationResult<StaffImportRow> {
  const { rows } = parseCsv(csvText);
  return validateCsvRows(rows, staffImportRowSchema);
}

/**
 * Generates an error report CSV for download
 */
export function generateCsvErrorReport(errorRows: CsvValidationRowError[]): string {
  const headers = ['Row Number', 'Field', 'Error Message', 'Raw Data'];
  const csvLines: string[] = [headers.join(',')];

  errorRows.forEach((err) => {
    err.errors.forEach((e) => {
      const rawDataJson = JSON.stringify(err.data).replace(/"/g, '""');
      csvLines.push(`${err.rowNumber},"${e.field}","${e.message}","${rawDataJson}"`);
    });
  });

  return csvLines.join('\n');
}

