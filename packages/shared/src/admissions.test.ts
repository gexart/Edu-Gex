import { describe, it, expect } from 'vitest';
import { generateAdmissionNumber } from './admissions.ts';

describe('Admission Number Generator', () => {
  it('generates standard CBSE admission number with sequence padding', () => {
    const result = generateAdmissionNumber({
      pattern: '{PREFIX}/{YEAR}/{SEQ:4}',
      prefix: 'THA',
      year: 2025,
      sequence: 42,
    });
    expect(result).toBe('THA/2025/0042');
  });

  it('supports 2-digit year token {YY}', () => {
    const result = generateAdmissionNumber({
      pattern: '{PREFIX}-{YY}-{SEQ:5}',
      prefix: 'DPS',
      year: 2026,
      sequence: 7,
    });
    expect(result).toBe('DPS-26-00007');
  });

  it('handles custom 6-digit sequence padding', () => {
    const result = generateAdmissionNumber({
      pattern: 'SCH/{YEAR}/{SEQ:6}',
      prefix: 'SCH',
      year: 2025,
      sequence: 1234,
    });
    expect(result).toBe('SCH/2025/001234');
  });

  it('defaults to 4-digit sequence if no length is specified in token', () => {
    const result = generateAdmissionNumber({
      pattern: '{PREFIX}/{YEAR}/{SEQ}',
      prefix: 'KV',
      year: 2024,
      sequence: 9,
    });
    expect(result).toBe('KV/2024/0009');
  });

  it('handles sequences exceeding padding length without truncation', () => {
    const result = generateAdmissionNumber({
      pattern: '{PREFIX}/{YEAR}/{SEQ:3}',
      prefix: 'MODERN',
      year: 2025,
      sequence: 12345,
    });
    expect(result).toBe('MODERN/2025/12345');
  });
});

