// npm run env:push: pushes .env.local values to the linked Vercel project with the Vercel CLI.
// Each value goes in on stdin (never as a command-line argument) and is never printed.
//   npm run env:push -- --dry-run   lists names and target environments only
// The owner runs it after `vercel login` and `vercel link`. It asks before overwriting a value.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { manifest, parseEnv, type VercelEnv } from './env.manifest';

const repo = resolve(import.meta.dirname, '..');
const root = process.env.PF_ROOT ?? repo; // the tests use a throwaway linked folder
const dryRun = process.argv.includes('--dry-run');
const yes = process.argv.includes('--yes');
const envFile = resolve(repo, process.env.PF_ENV_FILE ?? '.env.local');
const vercelBin = process.env.PF_VERCEL_BIN ?? 'vercel'; // the tests point this at a fake CLI

type Job = { name: string; env: VercelEnv; value: string; sensitive: boolean };

/** A local address (localhost, 127.0.0.1) must never become production's canonical URL. */
const isLocalUrl = (v: string) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(v);

function plan(values: Map<string, string>): { jobs: Job[]; skipped: string[] } {
  const jobs: Job[] = [];
  const skipped: string[] = [];
  for (const v of manifest) {
    for (const env of ['production', 'preview'] as VercelEnv[]) {
      const value = v.fixed?.[env] ?? (v.push.includes(env) ? values.get(v.name) : undefined);
      if (!value) continue;
      if (v.name === 'SITE_URL' && env === 'production' && isLocalUrl(value)) {
        skipped.push(`  skipped ${v.name} -> ${env}: the local value is a localhost address. Set the production URL in Vercel instead (ENV.md).`);
        continue;
      }
      jobs.push({ name: v.name, env, value, sensitive: v.secret });
    }
  }
  return { jobs, skipped };
}

function vercel(args: string[]): string {
  return execFileSync(vercelBin, args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function addVar(job: Job, force: boolean): Promise<void> {
  const args = ['env', 'add', job.name, '--environment', job.env, '--yes', job.sensitive ? '--sensitive' : '--no-sensitive'];
  if (force) args.push('--force');
  return new Promise((ok, fail) => {
    const child = spawn(vercelBin, args, { cwd: root, stdio: ['pipe', 'ignore', 'pipe'] });
    let err = '';
    child.stderr.on('data', (d) => (err += String(d)));
    child.on('error', fail);
    child.on('close', (code) => (code === 0 ? ok() : fail(new Error(`vercel env add ${job.name} (${job.env}) failed: ${err.replace(job.value, '[hidden]').trim().split('\n').pop()}`))));
    child.stdin.end(job.value); // the value travels on stdin only
  });
}

async function main() {
  if (!existsSync(envFile)) {
    console.error('No .env.local yet. Run npm run setup-env first.');
    process.exit(1);
  }
  const { jobs, skipped } = plan(parseEnv(readFileSync(envFile, 'utf8')));
  if (dryRun) {
    console.log('Would push (names and environments only):');
    for (const j of jobs) console.log(`  ${j.name} -> ${j.env}${j.sensitive ? ' (sensitive)' : ''}`);
    for (const s of skipped) console.log(s);
    return;
  }
  for (const s of skipped) console.log(s);

  try {
    vercel(['whoami']);
  } catch {
    console.error('Not logged in to Vercel. Run this yourself, then try again:\n  vercel login');
    process.exit(1);
  }
  if (!existsSync(resolve(root, '.vercel/project.json'))) {
    console.error('This folder is not linked to a Vercel project. Run this yourself, then try again:\n  vercel link');
    process.exit(1);
  }

  const existing = new Map<VercelEnv, Set<string>>();
  for (const env of ['production', 'preview'] as VercelEnv[]) {
    // `vercel env ls` lists names; values stay encrypted. Only the names are kept.
    const out = vercel(['env', 'ls', env]);
    existing.set(env, new Set(manifest.map((m) => m.name).filter((n) => new RegExp(`(^|\\s)${n}(\\s|$)`, 'm').test(out))));
  }

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  for (const job of jobs) {
    const exists = existing.get(job.env)!.has(job.name);
    if (exists && !yes) {
      const a = (await rl.question(`${job.name} already exists in ${job.env}. Overwrite? (y/N) `)).trim().toLowerCase();
      if (a !== 'y') {
        console.log(`  kept ${job.name} (${job.env})`);
        continue;
      }
    }
    await addVar(job, exists);
    console.log(`  pushed ${job.name} -> ${job.env}`);
  }
  rl.close();
  console.log('Done. Values were sent on stdin and never printed.');
}

await main();
