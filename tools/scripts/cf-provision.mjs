// Create the Cloudflare resources for one environment and print the IDs to paste into
// apps/edge/wrangler.jsonc and apps/jobs/wrangler.jsonc (REPLACE_* placeholders).
//
//   CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... \
//   HYPERDRIVE_ORIGIN_URL=postgres://edugex_api:...@db.<ref>.supabase.co:5432/postgres \
//   HYPERDRIVE_REPLICA_URL=postgres://edugex_api:...@<replica-host>:5432/postgres \
//   node tools/scripts/cf-provision.mjs staging
//
// Safe to re-run: existing resources produce an error line and are skipped.
import { execFileSync } from 'node:child_process';

const env = process.argv[2];
if (!['dev', 'staging', 'production'].includes(env ?? '')) {
  console.error('usage: cf-provision.mjs <dev|staging|production>');
  process.exit(1);
}
const sfx = env === 'production' ? '' : `-${env}`;
const run = (args) => {
  try {
    const out = execFileSync('pnpm', ['--filter', '@edugex/edge', 'exec', 'wrangler', ...args], {
      encoding: 'utf8',
      shell: process.platform === 'win32',
    });
    console.log(out.trim());
  } catch (e) {
    console.log(
      `(skipped) wrangler ${args.join(' ')}: ${String(e.stderr || e.message).split('\n')[0]}`,
    );
  }
};

console.log(`\n== Provisioning EduGex ${env} ==\n`);
run(['kv', 'namespace', 'create', `edugex-kv${sfx}`]);
// Location hint apac: best effort only, NOT an India residency guarantee (DECISIONS.md).
run(['r2', 'bucket', 'create', `edugex-files${sfx}`, '--location', 'apac']);
run(['d1', 'create', `edugex-platform${sfx}`, '--location', 'apac']);
for (const q of [
  'import',
  'pdf',
  'notify-fanout',
  'send-urgent',
  'send-bulk',
  'readmodel',
  'payments',
  'archive',
  'dlq',
]) {
  run(['queues', 'create', `edugex-${q}${sfx}`, '--message-retention-period-secs', '1209600']);
}
if (process.env.HYPERDRIVE_ORIGIN_URL) {
  // Tenant data: caching MUST be disabled (ADR-database, Amendment 2).
  run([
    'hyperdrive',
    'create',
    `edugex-primary${sfx}`,
    `--connection-string=${process.env.HYPERDRIVE_ORIGIN_URL}`,
    '--caching-disabled',
  ]);
}
if (process.env.HYPERDRIVE_REPLICA_URL) {
  run([
    'hyperdrive',
    'create',
    `edugex-replica-cached${sfx}`,
    `--connection-string=${process.env.HYPERDRIVE_REPLICA_URL}`,
  ]);
}
console.log(
  '\nPaste the printed IDs into both wrangler.jsonc files, then set secrets (docs/DEPLOY.md).',
);
