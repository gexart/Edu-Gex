// Update docs/TASKS.md: node tools/scripts/ledger.mjs T1.5 "~" "optional note"
import { readFileSync, writeFileSync } from 'node:fs';

const [id, mark, note] = process.argv.slice(2);
if (!id || !['x', '~', '!', ' '].includes(mark ?? '')) {
  console.error('usage: ledger.mjs <taskId> <x|~|!|" "> [note]');
  process.exit(1);
}
const file = new URL('../../docs/TASKS.md', import.meta.url);
const lines = readFileSync(file, 'utf8').split('\n');
const i = lines.findIndex((l) => l.startsWith(`- [`) && l.slice(6).startsWith(`${id} `));
if (i < 0) {
  console.error(`task ${id} not found`);
  process.exit(1);
}
const title = lines[i].slice(6 + id.length + 1).replace(/ _\(.*\)_$/, '');
lines[i] = `- [${mark}] ${id} ${title}${note ? ` _(${note})_` : ''}`;
writeFileSync(file, lines.join('\n'));
console.log(lines[i]);
