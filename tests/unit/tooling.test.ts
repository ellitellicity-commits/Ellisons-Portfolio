// Secret scan, GitHub tree building and the env scripts. Every key-like string here is built at
// runtime from harmless pieces, so this file passes its own secret scan.
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { blockedPath, scanLines, withoutSvgGeometry } from '../../scripts/secret-scan';
import { buildTree, cleanText, readmeExcerpt } from '../../scripts/fetch-github';
import { manifest, parseEnv, serializeEnv } from '../../scripts/env.manifest';

const root = resolve(import.meta.dirname, '../..');
const tsx = join(root, 'node_modules/.bin/tsx');
const fake = {
  resend: `re_${'Fake'.repeat(4)}_${'Demo'.repeat(4)}`,
  github: `github_pat_${'x1'.repeat(15)}`,
  aws: `AKIA${'FAKE'.repeat(4)}`,
  pem: `-----BEGIN RSA ${'PRIVATE'} KEY-----`,
};
const rulesFor = (file: string, text: string) => scanLines(file, [{ n: 1, text }]).map((f) => f.rule);

describe('secret scan', () => {
  it('blocks key-like strings in any file', () => {
    expect(rulesFor('notes.md', `key: ${fake.resend}`)).toContain('resend-api-key');
    expect(rulesFor('notes.md', fake.github)).toContain('github-token');
    expect(rulesFor('notes.md', fake.aws)).toContain('aws-access-key');
    expect(rulesFor('notes.md', fake.pem)).toContain('private-key');
    expect(rulesFor('deploy.sh', `${'RATE_LIMIT_SALT'}=${'abcdef123456'}`)).toContain('assigned-secret');
    expect(rulesFor('deploy.sh', `${'RESEND_API_KEY'}="${'abcdef123456'}"`)).toContain('assigned-secret');
    expect(rulesFor('a.test.ts', `f('${'RESEND_API_KEY'}=')).toEqual([]);`)).toEqual([]); // an empty value inside code
  });

  it('does not flag code that reads a variable', () => {
    expect(rulesFor('src/server/mailbox.ts', `{ MAILBOX_TO: deps.config.to }`)).toEqual([]);
    expect(rulesFor('api/mailbox.ts', 'const key = process.env.RESEND_API_KEY;')).toEqual([]);
  });

  it('blocks .env files (except .env.example), a value in .env.example, and private files', () => {
    expect(blockedPath('.env.local')).toBe('env-file');
    expect(blockedPath('config/.env')).toBe('env-file');
    expect(blockedPath('.env.example')).toBeNull();
    expect(rulesFor('.env.example', 'RESEND_API_KEY=x')).toContain('env-example-value');
    expect(rulesFor('.env.example', 'RESEND_API_KEY=')).toEqual([]);
    expect(blockedPath('content/Ellison_Naz_Resume_NEW.pdf')).toBe('resume-pdf');
    expect(blockedPath('public/Ellison_James_Naz_Resume.pdf')).toBe('resume-pdf');
    expect(blockedPath('public/Ellison_Naz_Resume.pdf')).toBeNull();
    expect(blockedPath('scene.blend')).toBe('blend-file');
    expect(blockedPath(`public/photos/${['Ellison', 'ResearchAssistant', '2'].join('_')}.avif`)).toBe('held-back-photo');
    expect(blockedPath('Screenshot 0008-12-02 at 19.02.49.png')).toBe('original-screenshot');
  });

  it('the public resume is the very file that was checked for a phone number and an email address (#130)', () => {
    // A PDF's text is packed, so the scan above can't read it. A new version: check it, hidden parts too, then put its sum here.
    const sum = createHash('sha256').update(readFileSync(join(root, 'public/Ellison_Naz_Resume.pdf'))).digest('hex');
    expect(sum).toBe('1bc0d2c776bd95104e1170c3b46e54026a15650dc3d9c1c71beb718d92dbb7a7');
  });

  it('blocks phone numbers and email addresses in site content only', () => {
    const email = ['hello', 'example.com'].join('@');
    expect(rulesFor('content/site.ts', `prompt: '${email}'`)).toContain('email-address');
    expect(rulesFor('content/site.ts', `'${['647', '555', '0142'].join(' ')}'`)).toContain('phone-number');
    expect(rulesFor('tests/unit/x.test.ts', email)).toEqual([]);
  });

  it("SVG shape data is not a phone number, but a phone number anywhere else in an SVG still is (#31)", () => {
    const phone = ['647', '555', '0142'].join(' ');
    // GitHub's official Invertocat passes unchanged.
    const svg = readFileSync(join(root, 'public/brand/github-invertocat.svg'), 'utf8').split('\n').map((text, i) => ({ n: i + 1, text }));
    expect(scanLines('public/brand/github-invertocat.svg', svg)).toEqual([]);
    expect(rulesFor('public/brand/x.svg', '<path d="M41.4395 69.3848C28.8066 67.8535 19.9062 58.7617 19.9062 46.9902Z"/>')).toEqual([]);
    expect(rulesFor('public/brand/x.svg', '<polygon points="10,20 30,40 50,60 70,80 90,10 20,30"/>')).toEqual([]);
    expect(rulesFor('public/brand/x.svg', '<g transform="translate(64.7555 01.42) scale(1.2345678)">')).toEqual([]);
    // Still blocked: text, labels, other attributes, a d attribute holding more than geometry, and non-SVG files.
    expect(rulesFor('public/brand/x.svg', `<text x="1" y="2">${phone}</text>`)).toContain('phone-number');
    expect(rulesFor('public/brand/x.svg', `<svg aria-label="${phone}">`)).toContain('phone-number');
    expect(rulesFor('public/brand/x.svg', `<path data-x="${phone}" d="M1 2Z"/>`)).toContain('phone-number');
    expect(rulesFor('public/brand/x.svg', `<path d="M1 2Z"/><title>Call ${phone}</title>`)).toContain('phone-number');
    expect(rulesFor('public/brand/x.svg', `<path d="Call: ${phone}"/>`)).toContain('phone-number');
    expect(rulesFor('public/brand/x.svg', '<a href="tel:6475550142">')).toContain('phone-number');
    expect(rulesFor('content/site.ts', `d="${phone}"`)).toContain('phone-number');
    expect(rulesFor('index.html', `<path d="${phone}"/>`)).toContain('phone-number');
    // The email check always sees the full line.
    expect(rulesFor('public/brand/x.svg', `<path d="M1 2Z"/><desc>${['hello', 'example.com'].join('@')}</desc>`)).toContain('email-address');
    expect(withoutSvgGeometry('public/a.svg', '<path d="M1 2Z" fill="black"/>')).toBe('<path d="" fill="black"/>');
  });

  it('the pre-commit hook really blocks a commit with a fake key (temporary repo)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pf-scan-'));
    const git = (...a: string[]) => execFileSync('git', a, { cwd: dir, stdio: 'pipe' });
    git('init', '-q');
    git('config', 'user.email', 'test@localhost');
    git('config', 'user.name', 'test');
    writeFileSync(join(dir, 'demo.txt'), `RESEND_API_KEY=${fake.resend}\n`);
    git('add', 'demo.txt');
    const r = spawnSync(tsx, [join(root, 'scripts/secret-scan.ts'), '--staged'], { cwd: dir, encoding: 'utf8' });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('demo.txt:1');
    expect(r.stderr).not.toContain(fake.resend); // the value is never printed
  });
});

describe('GitHub data', () => {
  it('builds tabs and papers with the safety filter and limits', () => {
    const items = [
      { path: 'src', type: 'tree' as const },
      { path: 'src/a.ts', type: 'blob' as const },
      { path: '.env', type: 'blob' as const },
      { path: 'keys/id_rsa', type: 'blob' as const },
      { path: 'server.pem', type: 'blob' as const },
      { path: 'a/b/c/d', type: 'tree' as const },
      ...Array.from({ length: 45 }, (_, i) => ({ path: `f${String(i).padStart(2, '0')}.md`, type: 'blob' as const })),
    ];
    const t = buildTree('repo', items);
    expect(t.tabs.map((x) => x.name)).toEqual(['src']);
    expect(t.tabs[0]!.papers).toEqual(['a.ts']);
    expect(t.papers).not.toContain('.env');
    expect(t.papers).not.toContain('server.pem');
    expect(t.papers).toHaveLength(40);
    expect(t.truncated).toBe(true);
  });

  it('keeps README excerpts plain, short and free of em dashes and addresses', () => {
    const md = `# Title\n\nSome **bold** text ${String.fromCharCode(0x2014)} and a [link](https://x.y).\n\n${'word '.repeat(100)}`;
    const ex = readmeExcerpt(md)!;
    expect(ex.length).toBeLessThanOrEqual(280);
    expect(ex).not.toMatch(/[*#—]/);
    expect(ex.startsWith('Title Some bold text - and a link.')).toBe(true);
    expect(cleanText(`write to ${['me', 'x.io'].join('@')}`)).toBeNull();
  });
});

describe('env scripts', () => {
  it('the manifest names every variable in .env.example, and nothing more', () => {
    const example = [...parseEnv(readFileSync(join(root, '.env.example'), 'utf8')).keys()].sort();
    expect(manifest.map((m) => m.name).sort()).toEqual(example);
  });

  it('setup-env writes the file with mode 600, never prints a value, and keeps existing values', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pf-env-'));
    const file = join(dir, '.env.local');
    const secret = `re_${'Throwaway'.repeat(3)}`;
    // Answers in manifest order for the variables setup-env asks about.
    const asked = manifest.filter((m) => m.local !== 'no').map((m) => m.name);
    const answers = asked.map((n) => (n === 'RESEND_API_KEY' ? secret : n === 'MAILBOX_MODE' ? 'log' : ''));
    const r = spawnSync(tsx, [join(root, 'scripts/setup-env.ts'), '--file', file], { input: `${answers.join('\n')}\n`, encoding: 'utf8', cwd: root });
    expect(r.status).toBe(0);
    expect(r.stdout + r.stderr).not.toContain(secret);
    expect(statSync(file).mode & 0o777).toBe(0o600);
    const values = parseEnv(readFileSync(file, 'utf8'));
    expect(values.get('RESEND_API_KEY')).toBe(secret);
    expect(values.get('RATE_LIMIT_SALT')).toMatch(/^[0-9a-f]{64}$/); // generated
    expect(values.get('MAILBOX_FROM')).toContain('onboarding@resend.dev'); // suggested default
    // A second run with only Enter keeps everything.
    const again = spawnSync(tsx, [join(root, 'scripts/setup-env.ts'), '--file', file], { input: '\n'.repeat(asked.length), encoding: 'utf8', cwd: root });
    expect(again.status).toBe(0);
    expect(parseEnv(readFileSync(file, 'utf8')).get('RESEND_API_KEY')).toBe(secret);
    expect(again.stdout).toContain('RESEND_API_KEY: set');
  });

  it('env:push sends each value on stdin, never as an argument (fake Vercel CLI)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pf-push-'));
    const envFile = join(dir, '.env.local');
    const secret = `re_${'Throwaway'.repeat(3)}`;
    writeFileSync(envFile, serializeEnv(new Map([['RESEND_API_KEY', secret], ['RATE_LIMIT_SALT', 'f'.repeat(64)], ['MAILBOX_FROM', 'Portfolio Mailbox <sender>']])));
    const dry = spawnSync(tsx, [join(root, 'scripts/env-push.ts'), '--dry-run'], { env: { ...process.env, PF_ENV_FILE: envFile }, encoding: 'utf8', cwd: root });
    expect(dry.status).toBe(0);
    expect(dry.stdout).toContain('RESEND_API_KEY -> production (sensitive)');
    expect(dry.stdout).toContain('MAILBOX_MODE -> production');
    expect(dry.stdout).not.toContain(secret);
    expect(dry.stdout).not.toContain('PHOTOS_SOURCE_DIR');

    // A real run against a fake Vercel CLI in a throwaway "linked" folder.
    mkdirSync(join(dir, '.vercel'));
    writeFileSync(join(dir, '.vercel/project.json'), '{}');
    const log = join(dir, 'calls.log');
    const fakeCli = join(dir, 'vercel');
    // Records the arguments and the stdin byte count (never the value) for each `env add`.
    writeFileSync(fakeCli, `#!/bin/sh\nif [ "$1" = "env" ] && [ "$2" = "add" ]; then n=$(cat | wc -c | tr -d ' '); echo "ARGS:$* STDIN_BYTES:$n" >> "${log}"; fi\nexit 0\n`);
    chmodSync(fakeCli, 0o755);
    const run = spawnSync(tsx, [join(root, 'scripts/env-push.ts'), '--yes'], { env: { ...process.env, PF_ENV_FILE: envFile, PF_VERCEL_BIN: fakeCli, PF_ROOT: dir }, encoding: 'utf8', cwd: root });
    expect(run.status).toBe(0);
    expect(run.stdout + run.stderr).not.toContain(secret);
    const calls = readFileSync(log, 'utf8').trim().split('\n');
    expect(calls.join('\n')).not.toContain(secret); // never an argument
    const resend = calls.find((c) => c.includes('env add RESEND_API_KEY'))!;
    expect(resend).toContain('--environment production');
    expect(resend).toContain('--sensitive');
    expect(resend).toContain(`STDIN_BYTES:${secret.length}`); // the value arrived on stdin
    expect(calls.some((c) => c.includes('env add MAILBOX_MODE --environment production') && c.includes('STDIN_BYTES:4'))).toBe(true); // "send"
    expect(calls.some((c) => c.includes('PHOTOS_SOURCE_DIR'))).toBe(false);
  });

  it('env:push never sends a localhost SITE_URL to production', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pf-push-'));
    const envFile = join(dir, '.env.local');
    writeFileSync(envFile, serializeEnv(new Map([['SITE_URL', 'http://localhost:5173'], ['RATE_LIMIT_SALT', 'f'.repeat(64)]])));
    const dry = spawnSync(tsx, [join(root, 'scripts/env-push.ts'), '--dry-run'], { env: { ...process.env, PF_ENV_FILE: envFile }, encoding: 'utf8', cwd: root });
    expect(dry.status).toBe(0);
    expect(dry.stdout).not.toContain('SITE_URL -> production\n');
    expect(dry.stdout).toContain('skipped SITE_URL -> production');
    expect(dry.stdout).not.toContain('localhost:5173'); // the value itself is never printed

    writeFileSync(envFile, serializeEnv(new Map([['SITE_URL', 'https://example.vercel.app'], ['RATE_LIMIT_SALT', 'f'.repeat(64)]])));
    const real = spawnSync(tsx, [join(root, 'scripts/env-push.ts'), '--dry-run'], { env: { ...process.env, PF_ENV_FILE: envFile }, encoding: 'utf8', cwd: root });
    expect(real.stdout).toContain('SITE_URL -> production');
    expect(real.stdout).not.toContain('skipped');
  });
});
