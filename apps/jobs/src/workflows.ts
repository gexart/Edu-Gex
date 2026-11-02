import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from 'cloudflare:workers';

/**
 * Workflow classes bound in wrangler.jsonc. Each long-running business job orchestrates
 * chunked queue work (ADR-queues §1). Implementations land with their tasks; until then a
 * class fails loudly instead of silently succeeding.
 */
abstract class NotYetImplemented extends WorkflowEntrypoint<Env, unknown> {
  protected abstract task: string;
  override async run(_event: WorkflowEvent<unknown>, step: WorkflowStep): Promise<void> {
    await step.do('not implemented', async () => {
      throw new Error(`Workflow for ${this.task} is not implemented yet`);
    });
  }
}

export class ImportWorkflow extends NotYetImplemented {
  protected task = 'T2.2';
}
export class ReportCardWorkflow extends NotYetImplemented {
  protected task = 'T3.5';
}
export class ResultPublishWorkflow extends NotYetImplemented {
  protected task = 'T3.6';
}
export class PromotionWorkflow extends NotYetImplemented {
  protected task = 'T2.3';
}
export class PayrollWorkflow extends NotYetImplemented {
  protected task = 'T4.6';
}
export class OnboardingWorkflow extends NotYetImplemented {
  protected task = 'T7.1';
}
