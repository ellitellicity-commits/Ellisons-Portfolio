// npm run setup-env: asks for each variable and writes .env.local (mode 600).
// - Refuses to run unless git confirms .env.local is ignored.
// - Secret prompts are hidden (no echo). Values come from the terminal, never from arguments,
//   so nothing lands in shell history. Values are never printed: only "set" or "not set".
// - Enter keeps an existing value. Light format checks never show the value.
// --file <path> writes somewhere else (used by the tests with throwaway values).
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { manifest, parseEnv, serializeEnv } from './env.manifest';

const root = resolve(import.meta.dirname, '..');
const fileArg = process.argv.indexOf('--file');
const target = fileArg > -1 ? resolve(process.argv[fileArg + 1]!) : resolve(root, '.env.local');

function ensureIgnored() {
  if (fileArg > -1 && !target.startsWith(root)) return; // a throwaway file outside the repo
  try {
    execFileSync('git', ['check-ignore', '-q', relative(root, target)], { cwd: root, stdio: 'ignore' });
  } catch {
    console.error(`Refusing to write ${relative(root, target)}: git does not ignore it. Check .gitignore first.`);
    process.exit(1);
  }
}

// ---------- Prompts ----------
const lines: string[] = [];
let waiting: ((l: string) => void) | null = null;
let rl: ReturnType<typeof createInterface> | null = null;
if (!process.stdin.isTTY) {
  rl = createInterface({ input: process.stdin });
  rl.on('line', (l) => (waiting ? (waiting(l), (waiting = null)) : lines.push(l)));
  rl.on('close', () => waiting?.(''));
}

function ask(question: string, hidden: boolean): Promise<string> {
  process.stdout.write(question);
  if (!process.stdin.isTTY) {
    if (hidden) process.stdout.write('\n');
    return new Promise((r) => (lines.length ? r(lines.shift()!) : (waiting = r)));
  }
  return new Promise((resolveAnswer) => {
    const stdin = process.stdin;
    let value = '';
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off('data', onData);
          process.stdout.write('\n');
          return resolveAnswer(value);
        }
        if (ch === '\u0003') {
          stdin.setRawMode(false);
          process.stdout.write('\n');
          process.exit(130);
        }
        if (ch === '\u007f' || ch === '\b') {
          if (value.length) {
            value = value.slice(0, -1);
            if (!hidden) process.stdout.write('\b \b');
          }
          continue;
        }
        value += ch;
        if (!hidden) process.stdout.write(ch); // secrets are never echoed, not even as stars
      }
    };
    stdin.on('data', onData);
  });
}

async function main() {
  ensureIgnored();
  const values = existsSync(target) ? parseEnv(readFileSync(target, 'utf8')) : new Map<string, string>();
  console.log(`Setting up ${relative(root, target) || target}. Press Enter to keep a value. Secret answers are hidden.\n`);

  for (const v of manifest) {
    if (v.local === 'no') continue;
    const has = Boolean(values.get(v.name));
    const hint = !has && v.suggest ? ` [Enter for ${v.suggest}]` : '';
    for (;;) {
      const answer = (await ask(`${v.name} (${has ? 'set' : 'not set'}): ${v.purpose}${hint}\n> `, v.secret)).trim();
      if (answer === '') {
        if (!has && v.suggest) values.set(v.name, v.suggest);
        if (!has && v.generate === 'salt') {
          values.set(v.name, randomBytes(32).toString('hex'));
          console.log(`  generated a new ${v.name}`);
        }
        break;
      }
      if (v.format && !v.format.test.test(answer)) {
        console.log(`  that doesn't look right (expected ${v.format.hint}); try again or press Enter to skip`);
        continue;
      }
      values.set(v.name, answer);
      break;
    }
  }

  writeFileSync(target, serializeEnv(values), { mode: 0o600 });
  chmodSync(target, 0o600);
  rl?.close();
  console.log('\nWritten with owner-only permissions (600). Status:');
  for (const v of manifest) if (v.local !== 'no') console.log(`  ${v.name}: ${values.get(v.name) ? 'set' : 'not set'}`);
}

await main();
