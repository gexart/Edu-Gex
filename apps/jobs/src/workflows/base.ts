import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from 'cloudflare:workers';

/** Placeholder that fails loudly until its task is implemented (never silently succeeds). */
export abstract class NotYetImplemented extends WorkflowEntrypoint<Env, unknown> {
  protected abstract task: string;
  override async run(_event: WorkflowEvent<unknown>, step: WorkflowStep): Promise<void> {
    await step.do('not implemented', async () => {
      throw new Error(`Workflow for ${this.task} is not implemented yet`);
    });
  }
}
