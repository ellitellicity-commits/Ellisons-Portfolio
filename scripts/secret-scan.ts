// Secret scan (ENV.md, Pre-commit secret scan). Blocks a commit that adds:
//   - any .env* file other than .env.example, or a value in .env.example
//   - key-like strings (Resend, GitHub, AWS, private keys, Upstash, assigned secrets)
//   - a phone number or email address in site content; a held-back photo name
//   - the resume PDF, a .blend file, reference images or original screenshots
// Reports the file and line only, never the matched value.
//   --staged   staged changes (the pre-commit hook)
//   --all      every tracked file (the GitHub Actions job)
//   --files a b ...  given files (the tests)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { EMAIL, HELD_BACK, MAILTO, PHONE, TEL } from '../src/content/rules';

export type Finding = { file: string; line: number; rule: string };

export const KEY_PATTERNS: [string, RegExp][] = [
  ['resend-api-key', /\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{8,}|\bre_[A-Za-z0-9]{20,}/],
  ['github-token', /\bgithub_pat_[A-Za-z0-9_]{20,}|\bgh[pousr]_[A-Za-z0-9]{30,}/],
  ['aws-access-key', /\b(AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['private-key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['upstash-token', /UPSTASH_REDIS_REST_TOKEN\s*[=:]\s*['"]?[A-Za-z0-9_\-=]{16,}/],
  // NAME=value (env files, shell) or NAME: "literal" (JSON, YAML, code). Reading a variable is fine.
  ['assigned-secret', /\b(RESEND_API_KEY|GITHUB_TOKEN|RATE_LIMIT_SALT|UPSTASH_REDIS_REST_TOKEN|MAILBOX_TO)\s*=\s*(?:'[^'\s]{6,}'|"[^"\s]{6,}"|[^\s'"`$(){}]{6,})|\b(RESEND_API_KEY|GITHUB_TOKEN|RATE_LIMIT_SALT|UPSTASH_REDIS_REST_TOKEN|MAILBOX_TO)['"]?\s*:\s*['"][^'"]{6,}['"]/],
];

/** Site content: where phone numbers and email addresses must never appear. */
const SITE_CONTENT = /^(content\/|src\/(?!server\/)|public\/|index\.html$)/;

export function blockedPath(path: string): string | null {
  const name = path.split('/').pop() ?? path;
  if (/^\.env/.test(name) && name !== '.env.example') return 'env-file';
  if (/\.(pem|key|p12)$/i.test(name)) return 'key-file';
  // the public resume alone may be committed: tests/unit/tooling.test.ts holds it to the version that was checked
  if (/\.pdf$/i.test(path) && path !== 'public/Ellison_Naz_Resume.pdf') return 'resume-pdf';
  if (/\.blend\d?$/i.test(name)) return 'blend-file';
  if (/^(references|Portfolio Pictures)\//.test(path)) return 'reference-image';
  if (/^Screenshot /.test(name)) return 'original-screenshot';
  if (HELD_BACK.some((r) => r.test(name))) return 'held-back-photo';
  return null;
}

// SVG shape data (#31): path coordinates are long runs of digits that the phone pattern can match.
// In .svg files only, and for the phone check only, a geometry attribute is ignored when its value
// holds nothing but numbers and path commands (d, points, viewBox) or numeric transforms. Text,
// titles, labels and every other attribute are still checked, and the email, key and held-back checks
// always see the full line.
const SVG_GEOMETRY_ATTR = /(\s(?:d|points|viewBox)\s*=\s*)(["'])[-+0-9.eE,\sMmLlHhVvCcSsQqTtAaZz]*\2/g;
const SVG_TRANSFORM_ATTR = /(\stransform\s*=\s*)(["'])(?:\s*(?:matrix|translate|scale|rotate|skewX|skewY)\([-+0-9.eE,\s]*\)\s*,?)*\2/g;

export function withoutSvgGeometry(file: string, text: string): string {
  if (!/\.svg$/i.test(file)) return text;
  return text.replace(SVG_GEOMETRY_ATTR, '$1$2$2').replace(SVG_TRANSFORM_ATTR, '$1$2$2');
}

export function scanLines(file: string, lines: { n: number; text: string }[]): Finding[] {
  const out: Finding[] = [];
  const isSite = SITE_CONTENT.test(file);
  for (const { n, text } of lines) {
    for (const [rule, re] of KEY_PATTERNS) if (re.test(text)) out.push({ file, line: n, rule });
    if (file === '.env.example' && /^\s*[A-Z0-9_]+\s*=\s*\S/.test(text)) out.push({ file, line: n, rule: 'env-example-value' });
    if (isSite) {
      if (PHONE.test(withoutSvgGeometry(file, text)) || TEL.test(text)) out.push({ file, line: n, rule: 'phone-number' });
      if (EMAIL.test(text) || MAILTO.test(text)) out.push({ file, line: n, rule: 'email-address' });
      if (HELD_BACK.some((r) => r.test(text))) out.push({ file, line: n, rule: 'held-back-photo' });
    }
  }
  return out;
}

function git(args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

/** Added lines per file from the staged diff. */
function stagedAdditions(): Map<string, { n: number; text: string }[]> {
  const diff = git(['diff', '--cached', '-U0', '--no-color', '--diff-filter=ACMR']);
  const out = new Map<string, { n: number; text: string }[]>();
  let file = '';
  let n = 0;
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) {
      file = line.slice(4).replace(/^b\//, '');
      out.set(file, out.get(file) ?? []);
    } else if (line.startsWith('@@')) {
      n = Number(/\+(\d+)/.exec(line)?.[1] ?? 0);
    } else if (line.startsWith('+') && file) {
      out.get(file)!.push({ n, text: line.slice(1) });
      n++;
    }
  }
  return out;
}

function readLines(file: string) {
  if (!existsSync(file)) return [];
  const buf = readFileSync(file);
  if (buf.includes(0)) return []; // binary: path rules only
  return buf.toString('utf8').split('\n').map((text, i) => ({ n: i + 1, text }));
}

function gitleaksAvailable(): boolean {
  try {
    execFileSync('gitleaks', ['version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function main() {
  const mode = process.argv.includes('--all') ? 'all' : process.argv.includes('--files') ? 'files' : 'staged';
  const findings: Finding[] = [];
  let files: Map<string, { n: number; text: string }[]>;

  if (mode === 'staged') {
    const names = git(['diff', '--cached', '--name-only', '--diff-filter=ACMR']).split('\n').filter(Boolean);
    files = stagedAdditions();
    for (const f of names) if (!files.has(f)) files.set(f, []);
  } else {
    const list = mode === 'all' ? git(['ls-files']).split('\n').filter(Boolean) : process.argv.slice(process.argv.indexOf('--files') + 1);
    files = new Map(list.map((f) => [f, readLines(resolve(f))]));
  }

  for (const [file, lines] of files) {
    const blocked = blockedPath(file);
    if (blocked) findings.push({ file, line: 0, rule: blocked });
    if (file === 'scripts/secret-scan.ts' || file === 'src/content/rules.ts') continue; // the patterns themselves
    findings.push(...scanLines(file, lines));
  }

  if (mode === 'staged' && gitleaksAvailable()) {
    try {
      execFileSync('gitleaks', ['protect', '--staged', '--redact', '--no-banner'], { stdio: 'ignore' });
    } catch {
      findings.push({ file: '(staged changes)', line: 0, rule: 'gitleaks' });
    }
  }

  if (findings.length) {
    console.error('Secret scan blocked this commit. Nothing was printed from the matches:');
    for (const f of findings) console.error(`  ${f.file}${f.line ? `:${f.line}` : ''}  [${f.rule}]`);
    console.error('Remove the value (keep secrets in .env.local or Vercel), then commit again.');
    process.exit(1);
  }
  console.log(`Secret scan: clean (${files.size} file(s), ${mode}).`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
