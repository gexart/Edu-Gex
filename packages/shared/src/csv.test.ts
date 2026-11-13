import { describe, it, expect } from 'vitest';
import {
  parseCsv,
  validateStudentCsv,
  validateStaffCsv,
  generateCsvErrorReport,
} from './csv.ts';

describe('CSV Parser and Validator', () => {
  it('parses CSV with quoted strings and embedded commas', () => {
    const rawCsv = `admissionNo,firstName,lastName,addressLine
"THA/001","Aarav","Sharma","Flat 402, Green Valley Apartments"
"THA/002","Diya","Verma","House #12, Sector 4"`;

    const { headers, rows } = parseCsv(rawCsv);
    expect(headers).toEqual(['admissionNo', 'firstName', 'lastName', 'addressLine']);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.['admissionNo']).toBe('THA/001');
    expect(rows[0]?.['addressLine']).toBe('Flat 402, Green Valley Apartments');
    expect(rows[1]?.['firstName']).toBe('Diya');
  });

  it('validates correct student CSV data successfully', () => {
    const validCsv = `admissionNo,firstName,lastName,dob,gender,className,sectionName,fatherName,guardianPhone,addressLine,city,pincode
THA/001,Aarav,Sharma,2014-05-12,male,Class 5,A,Rajesh Sharma,9876543210,123 Park Street,Delhi,110001
THA/002,Ananya,Patel,2015-08-22,female,Class 4,B,Suresh Patel,9811223344,45 Civil Lines,Delhi,110054`;

    const result = validateStudentCsv(validCsv);
    expect(result.totalRows).toBe(2);
    expect(result.validRows).toHaveLength(2);
    expect(result.errorRows).toHaveLength(0);
    expect(result.validRows[0]?.firstName).toBe('Aarav');
    expect(result.validRows[1]?.guardianPhone).toBe('9811223344');
  });

  it('detects invalid fields in student CSV and returns row-level errors', () => {
    const invalidCsv = `admissionNo,firstName,lastName,dob,gender,className,sectionName,fatherName,guardianPhone,addressLine,city,pincode
THA/001,,Sharma,invalid-date,male,Class 5,A,Rajesh Sharma,12345,123 Park Street,Delhi,110001
THA/002,Diya,Verma,2014-06-15,unknown_gender,Class 5,A,Ramesh Verma,9876543210,456 Lake View,Delhi,123`;

    const result = validateStudentCsv(invalidCsv);
    expect(result.validRows).toHaveLength(0);
    expect(result.errorRows).toHaveLength(2);

    // Row 1 (actual line 2) errors: firstName, dob, guardianPhone
    const row1Errors = result.errorRows[0]?.errors;
    expect(row1Errors?.some((e) => e.field === 'firstName')).toBe(true);
    expect(row1Errors?.some((e) => e.field === 'dob')).toBe(true);
    expect(row1Errors?.some((e) => e.field === 'guardianPhone')).toBe(true);

    // Row 2 (actual line 3) errors: gender, pincode
    const row2Errors = result.errorRows[1]?.errors;
    expect(row2Errors?.some((e) => e.field === 'gender')).toBe(true);
    expect(row2Errors?.some((e) => e.field === 'pincode')).toBe(true);
  });

  it('generates downloadable error report CSV matching requirements', () => {
    const invalidCsv = `admissionNo,firstName,lastName,dob,gender,className,sectionName,fatherName,guardianPhone,addressLine,city,pincode
THA/001,,Sharma,2014-05-12,male,Class 5,A,Rajesh Sharma,9876543210,123 Park Street,Delhi,110001`;

    const result = validateStudentCsv(invalidCsv);
    expect(result.errorRows).toHaveLength(1);

    const report = generateCsvErrorReport(result.errorRows);
    expect(report).toContain('Row Number,Field,Error Message,Raw Data');
    expect(report).toContain('firstName');
    expect(report).toContain('First Name is required');
  });

  it('validates staff CSV rows', () => {
    const staffCsv = `empCode,firstName,lastName,email,phone,designation,department,isTeaching,joiningDate,gender
EMP001,Vikram,Malhotra,vikram@heritage.edu.in,9812345678,Senior PGT Physics,Science,true,2020-07-01,male
EMP002,Sunita,Rao,invalid-email,9876543210,TGT Mathematics,Math,1,2021-08-15,female`;

    const result = validateStaffCsv(staffCsv);
    expect(result.validRows).toHaveLength(1);
    expect(result.validRows[0]?.empCode).toBe('EMP001');
    expect(result.validRows[0]?.isTeaching).toBe(true);

    expect(result.errorRows).toHaveLength(1);
    expect(result.errorRows[0]?.errors[0]?.field).toBe('email');
  });
});

