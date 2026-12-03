// npm run validate (runs in prebuild). Fails the build with the rule and the field.
//   tsx scripts/validate-content.ts                 validates content/site.ts
//   tsx scripts/validate-content.ts --file x.json   validates a JSON copy (used by the tests)
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseContentNotes, validateContent } from '../src/content/validate';
import { photoAllowlist } from '../content/photos.config';

const root = resolve(import.meta.dirname, '..');
const fileArg = process.argv.indexOf('--file');

async function load(): Promise<unknown> {
  if (fileArg > -1) return JSON.parse(readFileSync(resolve(process.argv[fileArg + 1]!), 'utf8'));
  return (await import('../content/site')).site;
}

const notes = parseContentNotes(readFileSync(resolve(root, 'docs/content-notes.md'), 'utf8'));
if (!notes.aboutIntro || notes.interests.length !== 5) {
  console.error('validate-content: could not read the About intro and Interests from docs/content-notes.md');
  process.exit(1);
}

const result = validateContent(await load(), { ...notes, photoAllowlist });
for (const w of result.warnings) console.warn(`warning [${w.rule}] ${w.field}: ${w.message}`);
if (result.errors.length) {
  for (const e of result.errors) console.error(`error [${e.rule}] ${e.field}: ${e.message}`);
  console.error(`\nContent is invalid: ${result.errors.length} problem(s). The build stops here.`);
  process.exit(1);
}
console.log(`Content OK (${result.warnings.length} warning(s)).`);
