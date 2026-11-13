/**
 * Phase 10: Library Fines & Canteen POS Safety Engines
 */

export interface LibraryFineResult {
  overdueDays: number;
  chargeableDays: number;
  finePaise: number;
  fineRupees: number;
  isOverdue: boolean;
}

/**
 * Calculates library overdue fine based on due date, return date, and grace days.
 */
export function calculateLibraryFine(
  dueDateString: string,
  returnDateString: string = new Date().toISOString().slice(0, 10),
  finePerDayRupees: number = 5,
  graceDays: number = 0
): LibraryFineResult {
  const due = new Date(dueDateString);
  const returned = new Date(returnDateString);

  const diffMs = returned.getTime() - due.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) {
    return {
      overdueDays: 0,
      chargeableDays: 0,
      finePaise: 0,
      fineRupees: 0,
      isOverdue: false,
    };
  }

  const chargeableDays = Math.max(0, diffDays - graceDays);
  const fineRupees = chargeableDays * finePerDayRupees;
  const finePaise = fineRupees * 100;

  return {
    overdueDays: diffDays,
    chargeableDays,
    finePaise,
    fineRupees,
    isOverdue: true,
  };
}

export interface AllergenCheckResult {
  safe: boolean;
  matchedAllergens: string[];
  alertMessage?: string;
}

/**
 * Cross-references ordered food items against student health profile allergy alerts.
 */
export function screenCanteenOrderAllergens(
  studentAllergens: string[],
  orderItems: Array<{ name: string; allergens: string[] }>
): AllergenCheckResult {
  const normalizedStudentAllergens = studentAllergens.map((a) => a.toLowerCase().trim());
  const matchedAllergens = new Set<string>();
  const offendingItems: string[] = [];

  for (const item of orderItems) {
    const itemAllergens = item.allergens.map((a) => a.toLowerCase().trim());
    const overlaps = itemAllergens.filter((a) => normalizedStudentAllergens.includes(a));

    if (overlaps.length > 0) {
      overlaps.forEach((a) => matchedAllergens.add(a));
      offendingItems.push(`${item.name} (${overlaps.join(', ')})`);
    }
  }

  const matched = Array.from(matchedAllergens);
  const safe = matched.length === 0;

  let alertMessage: string | undefined;
  if (!safe) {
    alertMessage = `ALLERGY ALERT: Order contains allergens [${matched.join(', ')}] dangerous to student profile in items: ${offendingItems.join('; ')}.`;
  }

  return {
    safe,
    matchedAllergens: matched,
    alertMessage,
  };
}

export interface WalletTransactionCheck {
  allowed: boolean;
  reason?: string;
  remainingDailyAllowancePaise: number;
}

/**
 * Validates canteen wallet purchase against balance and parent-enforced daily spend caps.
 */
export function validateCanteenWalletSpend(
  walletBalancePaise: number,
  dailyLimitPaise: number,
  todayPriorSpendPaise: number,
  orderTotalPaise: number
): WalletTransactionCheck {
  if (walletBalancePaise < orderTotalPaise) {
    return {
      allowed: false,
      reason: `Insufficient wallet balance. Required: INR ${(orderTotalPaise / 100).toFixed(2)}, Available: INR ${(walletBalancePaise / 100).toFixed(2)}`,
      remainingDailyAllowancePaise: Math.max(0, dailyLimitPaise - todayPriorSpendPaise),
    };
  }

  const potentialTotalToday = todayPriorSpendPaise + orderTotalPaise;
  if (potentialTotalToday > dailyLimitPaise) {
    const remaining = Math.max(0, dailyLimitPaise - todayPriorSpendPaise);
    return {
      allowed: false,
      reason: `Exceeds daily parent-set spend cap of INR ${(dailyLimitPaise / 100).toFixed(2)}. Remaining allowance for today: INR ${(remaining / 100).toFixed(2)}`,
      remainingDailyAllowancePaise: remaining,
    };
  }

  return {
    allowed: true,
    remainingDailyAllowancePaise: dailyLimitPaise - potentialTotalToday,
  };
}

