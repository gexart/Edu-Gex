/**
 * Bank Reconciliation & Transaction Matching Engine
 * Matches imported statement rows against fee receipts and payment vouchers.
 */

export interface BankTransactionRow {
  id: string;
  transactionDate: string; // YYYY-MM-DD
  narration: string;
  referenceUtr?: string | null;
  debitPaise: number;
  creditPaise: number;
}

export interface ExpectedLedgerEntry {
  id: string;
  type: 'fee_receipt' | 'vendor_payment' | 'salary_payment';
  date: string;
  amountPaise: number;
  reference?: string | null;
  entityName: string;
}

export interface ReconciliationMatchResult {
  transactionId: string;
  status: 'matched_exact' | 'matched_approx' | 'unmatched';
  confidence: number; // 0.0 to 1.0
  matchedEntryId?: string;
  matchReason?: string;
}

/**
 * Calculates days difference between two ISO date strings (YYYY-MM-DD)
 */
function daysDifference(date1: string, date2: string): number {
  const d1 = new Date(date1).getTime();
  const d2 = new Date(date2).getTime();
  return Math.abs(Math.round((d1 - d2) / (1000 * 60 * 60 * 24)));
}

/**
 * Normalizes alphanumeric tokens for UTR / Reference comparison
 */
function normalizeRef(ref?: string | null): string {
  if (!ref) return '';
  return ref.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}

/**
 * Auto-matches bank transaction rows against institutional ledger entries
 */
export function matchBankTransactions(
  transactions: BankTransactionRow[],
  expectedEntries: ExpectedLedgerEntry[]
): ReconciliationMatchResult[] {
  const results: ReconciliationMatchResult[] = [];
  const matchedEntryIds = new Set<string>();

  for (const tx of transactions) {
    const isCredit = tx.creditPaise > 0;
    const txAmount = isCredit ? tx.creditPaise : tx.debitPaise;
    const txRefNorm = normalizeRef(tx.referenceUtr);
    const txNarrationNorm = normalizeRef(tx.narration);

    // Filter potential candidates matching inflow/outflow direction
    const candidates = expectedEntries.filter((e) => {
      if (matchedEntryIds.has(e.id)) return false;
      const isFee = e.type === 'fee_receipt';
      return isCredit ? isFee : !isFee;
    });

    let bestMatch: ExpectedLedgerEntry | null = null;
    let bestConfidence = 0;
    let bestReason = '';

    for (const c of candidates) {
      if (c.amountPaise !== txAmount) continue;

      const cRefNorm = normalizeRef(c.reference);
      const daysDiff = daysDifference(tx.transactionDate, c.date);

      // 1. Exact amount + Exact UTR / Reference match
      if (cRefNorm && (txRefNorm.includes(cRefNorm) || txNarrationNorm.includes(cRefNorm))) {
        bestMatch = c;
        bestConfidence = 1.0;
        bestReason = `Exact amount (₹${(txAmount / 100).toFixed(2)}) and matching UTR reference "${c.reference}"`;
        break; // Highest possible confidence
      }

      // 2. Exact amount + Date within 2 days
      if (daysDiff <= 2) {
        const conf = 0.9 - daysDiff * 0.05;
        if (conf > bestConfidence) {
          bestMatch = c;
          bestConfidence = conf;
          bestReason = `Exact amount match within ${daysDiff} day(s) of record date (${c.date})`;
        }
      } else if (daysDiff <= 7) {
        // 3. Exact amount + Date within 7 days
        const conf = 0.7;
        if (conf > bestConfidence) {
          bestMatch = c;
          bestConfidence = conf;
          bestReason = `Exact amount match within ${daysDiff} days of record date`;
        }
      }
    }

    if (bestMatch && bestConfidence >= 0.7) {
      matchedEntryIds.add(bestMatch.id);
      results.push({
        transactionId: tx.id,
        status: bestConfidence === 1.0 ? 'matched_exact' : 'matched_approx',
        confidence: bestConfidence,
        matchedEntryId: bestMatch.id,
        matchReason: bestReason,
      });
    } else {
      results.push({
        transactionId: tx.id,
        status: 'unmatched',
        confidence: 0,
        matchReason: 'No corresponding ledger voucher found with matching amount',
      });
    }
  }

  return results;
}

