/**
 * Autonomous Multi-Step Approval Workflows & Rule Automation Engine
 * Supports purchase requisition, staff leave, fee concession, certificate requests, and outing passes.
 */

export interface WorkflowStepConfig {
  stepNumber: number;
  role: string;
  name: string;
  autoApproveDays?: number;
}

export interface WorkflowDecision {
  nextStep: number | null;
  status: 'pending' | 'approved' | 'rejected' | 'escalated';
  assignedRole: string;
  actionMessage: string;
}

export function evaluateWorkflowStep(
  currentStep: number,
  steps: WorkflowStepConfig[],
  action: 'approve' | 'reject',
  amountPaise?: number,
  escalationThresholdPaise: number = 5000000 // Rs. 50,000 default threshold for Principal escalation
): WorkflowDecision {
  if (action === 'reject') {
    return {
      nextStep: null,
      status: 'rejected',
      assignedRole: 'none',
      actionMessage: `Workflow request rejected at step ${currentStep}.`,
    };
  }

  // Check financial escalation rule
  if (amountPaise && amountPaise > escalationThresholdPaise && currentStep < steps.length) {
    const principalStep = steps.find((s) => s.role === 'principal');
    if (principalStep && principalStep.stepNumber > currentStep) {
      return {
        nextStep: principalStep.stepNumber,
        status: 'escalated',
        assignedRole: 'principal',
        actionMessage: `High-value request (₹${(amountPaise / 100).toFixed(0)}) escalated directly to Principal for statutory signoff.`,
      };
    }
  }

  // Advance to next step
  if (currentStep < steps.length) {
    const nextStepNum = currentStep + 1;
    const nextConfig = steps.find((s) => s.stepNumber === nextStepNum) || steps[nextStepNum - 1];
    return {
      nextStep: nextStepNum,
      status: 'pending',
      assignedRole: nextConfig?.role || 'admin',
      actionMessage: `Approved step ${currentStep}. Forwarded to ${nextConfig?.name || 'next level'}.`,
    };
  }

  // Final approval reached
  return {
    nextStep: null,
    status: 'approved',
    assignedRole: 'completed',
    actionMessage: 'All mandatory approval tiers completed. Final authorization granted.',
  };
}

export interface AutomationTriggerContext {
  consecutiveAbsentDays?: number;
  feeOverdueDays?: number;
  inventoryStock?: number;
  reorderLevel?: number;
}

export function evaluateAutomationTrigger(
  triggerEvent: string,
  ctx: AutomationTriggerContext
): { shouldFire: boolean; actionPayload?: Record<string, unknown> } {
  switch (triggerEvent) {
    case 'student_absent_3_days': {
      if ((ctx.consecutiveAbsentDays || 0) >= 3) {
        return {
          shouldFire: true,
          actionPayload: {
            alertType: 'CRITICAL_ABSENCE',
            message: `Student absent for ${ctx.consecutiveAbsentDays} consecutive days. Urgent SMS alert dispatched to registered guardian and welfare officer.`,
            channel: 'sms_dlt',
          },
        };
      }
      return { shouldFire: false };
    }

    case 'fee_overdue_15_days': {
      if ((ctx.feeOverdueDays || 0) >= 15) {
        return {
          shouldFire: true,
          actionPayload: {
            alertType: 'FEE_DELINQUENCY_NOTICE',
            message: `Fee demand outstanding by ${ctx.feeOverdueDays} days past grace cutoff. Automated WhatsApp reminder queued with Razorpay payment link.`,
            channel: 'whatsapp',
          },
        };
      }
      return { shouldFire: false };
    }

    case 'low_inventory': {
      if (ctx.inventoryStock !== undefined && ctx.reorderLevel !== undefined && ctx.inventoryStock <= ctx.reorderLevel) {
        return {
          shouldFire: true,
          actionPayload: {
            alertType: 'LOW_STOCK_REORDER',
            message: `Current stock (${ctx.inventoryStock} units) is at or below threshold (${ctx.reorderLevel} units). Procurement requisition generated.`,
            channel: 'in_app',
          },
        };
      }
      return { shouldFire: false };
    }

    default:
      return { shouldFire: false };
  }
}

