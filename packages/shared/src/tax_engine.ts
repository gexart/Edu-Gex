/**
 * Indian Statutory Deductions & Tally XML Export Engine
 * Implements PF, ESI, TDS, and Tally-compatible XML voucher generator.
 */

export interface StatutoryDeductionResult {
  pfEmployeePaise: number;
  pfEmployerPaise: number;
  esiEmployeePaise: number;
  esiEmployerPaise: number;
  professionalTaxPaise: number;
  estimatedTdsMonthlyPaise: number;
  netPayablePaise: number;
}

/**
 * Calculates Indian Statutory Deductions:
 * - PF: 12% of basic salary capped at statutory wage ceiling of ₹15,000 (1,500,000 paise)
 * - ESI: 0.75% employee, 3.25% employer if gross salary <= ₹21,000 (2,100,000 paise)
 * - PT: Standard Indian Professional Tax slab (typically ₹200/mo)
 */
export function calculateStatutoryDeductions(
  basicSalaryPaise: number,
  grossSalaryPaise: number,
  annualTaxableIncomePaise: number = 0,
  isEsiApplicable: boolean = true
): StatutoryDeductionResult {
  // Statutory PF Ceiling: ₹15,000 (1,500,000 paise)
  const pfWageCeilingPaise = 1500000;
  const pfEligibleWage = Math.min(basicSalaryPaise, pfWageCeilingPaise);
  const pfEmployeePaise = Math.round(pfEligibleWage * 0.12);
  const pfEmployerPaise = Math.round(pfEligibleWage * 0.12);

  // ESI Wage Ceiling: ₹21,000 (2,100,000 paise)
  let esiEmployeePaise = 0;
  let esiEmployerPaise = 0;
  if (isEsiApplicable && grossSalaryPaise <= 2100000) {
    esiEmployeePaise = Math.round(grossSalaryPaise * 0.0075); // 0.75%
    esiEmployerPaise = Math.round(grossSalaryPaise * 0.0325); // 3.25%
  }

  // Professional Tax (Standard average monthly ₹200)
  const professionalTaxPaise = grossSalaryPaise > 1500000 ? 20000 : 0;

  // Monthly estimated TDS deduction based on New Tax Regime (Section 115BAC)
  let annualTdsPaise = 0;
  const taxableAnnual = Math.max(0, annualTaxableIncomePaise || grossSalaryPaise * 12);
  // Standard deduction of ₹75,000 in Budget 2024
  const netTaxable = Math.max(0, taxableAnnual - 7500000);

  if (netTaxable > 15000000) {
    annualTdsPaise += (netTaxable - 15000000) * 0.3;
    annualTdsPaise += 3000000 * 0.2;
    annualTdsPaise += 3000000 * 0.15;
    annualTdsPaise += 3000000 * 0.1;
    annualTdsPaise += 3000000 * 0.05;
  } else if (netTaxable > 12000000) {
    annualTdsPaise += (netTaxable - 12000000) * 0.2;
    annualTdsPaise += 3000000 * 0.15;
    annualTdsPaise += 3000000 * 0.1;
    annualTdsPaise += 3000000 * 0.05;
  } else if (netTaxable > 9000000) {
    annualTdsPaise += (netTaxable - 9000000) * 0.15;
    annualTdsPaise += 3000000 * 0.1;
    annualTdsPaise += 3000000 * 0.05;
  } else if (netTaxable > 6000000) {
    annualTdsPaise += (netTaxable - 6000000) * 0.1;
    annualTdsPaise += 3000000 * 0.05;
  } else if (netTaxable > 3000000) {
    annualTdsPaise += (netTaxable - 3000000) * 0.05;
  }

  // Section 87A rebate if taxable income is <= ₹7,00,000
  if (taxableAnnual <= 70000000) {
    annualTdsPaise = 0;
  }

  const estimatedTdsMonthlyPaise = Math.round(annualTdsPaise / 12);
  const totalDeductionsPaise =
    pfEmployeePaise + esiEmployeePaise + professionalTaxPaise + estimatedTdsMonthlyPaise;
  const netPayablePaise = Math.max(0, grossSalaryPaise - totalDeductionsPaise);

  return {
    pfEmployeePaise,
    pfEmployerPaise,
    esiEmployeePaise,
    esiEmployerPaise,
    professionalTaxPaise,
    estimatedTdsMonthlyPaise,
    netPayablePaise,
  };
}

/**
 * Tally XML Voucher Exporter
 * Generates official Tally-compatible XML format for importing Receipt, Payment, and Journal vouchers.
 */
export interface TallyVoucherInput {
  voucherNumber: string;
  date: string; // YYYY-MM-DD
  voucherType: 'Receipt' | 'Payment' | 'Journal';
  narration: string;
  debitLedger: string;
  creditLedger: string;
  amountPaise: number;
}

export function generateTallyXmlVouchers(
  companyName: string,
  vouchers: TallyVoucherInput[]
): string {
  const xmlLines: string[] = [
    '<ENVELOPE>',
    '  <HEADER>',
    '    <TALLYREQUEST>Import Data</TALLYREQUEST>',
    '  </HEADER>',
    '  <BODY>',
    '    <IMPORTDATA>',
    '      <REQUESTDESC>',
    '        <REPORTNAME>Vouchers</REPORTNAME>',
    '        <STATICVARIABLES>',
    `          <SVCURRENTCOMPANY>${escapeXml(companyName)}</SVCURRENTCOMPANY>`,
    '        </STATICVARIABLES>',
    '      </REQUESTDESC>',
    '      <REQUESTDATA>',
  ];

  for (const v of vouchers) {
    const formattedDate = v.date.replace(/-/g, ''); // YYYYMMDD
    const amountRupees = (v.amountPaise / 100).toFixed(2);

    xmlLines.push('        <TALLYMESSAGE xmlns:UDF="TallyUDF">');
    xmlLines.push(`          <VOUCHER VCHTYPE="${escapeXml(v.voucherType)}" ACTION="Create">`);
    xmlLines.push(`            <DATE>${formattedDate}</DATE>`);
    xmlLines.push(`            <VOUCHERTYPENAME>${escapeXml(v.voucherType)}</VOUCHERTYPENAME>`);
    xmlLines.push(`            <VOUCHERNUMBER>${escapeXml(v.voucherNumber)}</VOUCHERNUMBER>`);
    xmlLines.push(`            <NARRATION>${escapeXml(v.narration)}</NARRATION>`);

    // Debit Line
    xmlLines.push('            <ALLLEDGERENTRIES.LIST>');
    xmlLines.push(`              <LEDGERNAME>${escapeXml(v.debitLedger)}</LEDGERNAME>`);
    xmlLines.push('              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>');
    xmlLines.push(`              <AMOUNT>-${amountRupees}</AMOUNT>`);
    xmlLines.push('            </ALLLEDGERENTRIES.LIST>');

    // Credit Line
    xmlLines.push('            <ALLLEDGERENTRIES.LIST>');
    xmlLines.push(`              <LEDGERNAME>${escapeXml(v.creditLedger)}</LEDGERNAME>`);
    xmlLines.push('              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>');
    xmlLines.push(`              <AMOUNT>${amountRupees}</AMOUNT>`);
    xmlLines.push('            </ALLLEDGERENTRIES.LIST>');

    xmlLines.push('          </VOUCHER>');
    xmlLines.push('        </TALLYMESSAGE>');
  }

  xmlLines.push('      </REQUESTDATA>');
  xmlLines.push('    </IMPORTDATA>');
  xmlLines.push('  </BODY>');
  xmlLines.push('</ENVELOPE>');

  return xmlLines.join('\n');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

