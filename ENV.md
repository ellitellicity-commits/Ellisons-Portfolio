# Environment variables: Portfolio Forge

Every variable the site needs, where it lives and what it is for. **No real values appear in this repo, ever.** [.env.example](.env.example) lists the names with empty values.

Status: **Approved** (Stage 2, [#16](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/16); merged in PR [#23](https://github.com/ellitellicity-commits/Portfolio-Forge/pull/23)). Step 1 (PR [#28](https://github.com/ellitellicity-commits/Portfolio-Forge/pull/28)) built the code and the automation described below. The Vercel project is linked, its values are set, and the production `SITE_URL` is set ([#29](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/29), closed).

## Where variables live

| Place | What | In git? |
|---|---|---|
| `.env.local` (repo root) | local development values, created by `npm run setup-env` | **No.** `.env` and `.env.*` are gitignored (only `.env.example` is committed) |
| Vercel project settings, per environment (Production, Preview, Development) | deployed values, pushed with `npm run env:push` or entered in the dashboard | No |
| `.env.example` | names only, empty values | Yes |

Rules:
- **Secrets never reach the browser.** No variable is prefixed `VITE_` (Vite exposes those to client code). Only `api/mailbox.ts` and build scripts read these.
- Never print, log, echo or commit a value. Never paste a secret into a chat or an issue. Claude Code sessions never read `.env.local` and never create accounts or keys.
- `vercel env pull` writes `.env.local`; it stays gitignored. `.vercel/` (the local project link) is gitignored too.

## Variables

| Variable | Secret? | Used by | Local | Preview | Production | Purpose |
|---|---|---|---|---|---|---|
| `MAILBOX_TO` | private | `api/mailbox.ts` | yes | yes | **required** | the owner's **Resend account email**, the only address Resend's shared sender can deliver to. Never displayed on the site. |
| `MAILBOX_FROM` | no | `api/mailbox.ts` | yes | yes | **required** | **`onboarding@resend.dev`** (Resend's shared sender; e.g. `Portfolio Mailbox <onboarding@resend.dev>`). A custom domain comes later, not now ([#22](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/22)) |
| `MAILBOX_MODE` | no | `api/mailbox.ts` | `log` | `log` | `send` | `send` delivers through Resend; `log` validates and logs a redacted line without sending |
| `RESEND_API_KEY` | **yes** | `api/mailbox.ts` | optional | optional | **required** | sends the letter through the Resend API (free plan). The owner has already created it with **sending access only**; Stage 3's `setup-env` collects it with a hidden prompt |
| `RATE_LIMIT_MAX` | no | `api/mailbox.ts` | optional | optional | optional | letters per visitor per window (default `5`) |
| `RATE_LIMIT_WINDOW_SECONDS` | no | `api/mailbox.ts` | optional | optional | optional | window length (default `600`) |
| `RATE_LIMIT_DAILY_MAX` | no | `api/mailbox.ts` | optional | optional | optional | letters per day for the whole site (default `20`, so at most ~600 a month: well under Resend's free 100 a day and 3,000 a month) |
| `RATE_LIMIT_SALT` | **yes** | `api/mailbox.ts` | yes | yes | **required** | random string; visitor IPs are hashed with it, never stored raw |
| `UPSTASH_REDIS_REST_URL` | no | `api/mailbox.ts` | no | no | optional, later | a shared rate-limit store, only if per-instance limits ever prove too loose; not set up now |
| `UPSTASH_REDIS_REST_TOKEN` | **yes** | `api/mailbox.ts` | no | no | optional, later | token for the store above |
| `GITHUB_TOKEN` | **yes** | `scripts/fetch-github.ts` (build only) | optional | optional | recommended | raises the GitHub API limit for the build-time folder box fetch; without it the build uses up to ~46 of 60 unauthenticated requests an hour and falls back to the snapshot |
| `SITE_URL` | no | `scripts/prerender.tsx`, sitemap, canonical | `http://localhost:5173` | the preview URL (or unset) | **required** | canonical production URL (the default `*.vercel.app` address); never hard-coded |
| `PHOTOS_SOURCE_DIR` | no (but private path) | `scripts/build-photos.ts` | yes | no | no | folder with the original photos (`~/Desktop/Portfolio Pictures`); its `References/` subfolder holds the five hackathon screenshots for the thumbnails; local only, the photo build never runs on Vercel |

Set by Vercel, not by us: `VERCEL_ENV` (`production`, `preview`, `development`) decides noindex and the mailbox default; `VERCEL_URL` (the deployment host).

## Mailbox decision ([#22](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/22), closed)

- **Resend, free plan.** Sender `onboarding@resend.dev`, recipient = the owner's Resend account email, the visitor's email in **Reply-To**.
- **Rate limited** far below the free plan's 100 emails a day and 3,000 a month: 5 per visitor per 10 minutes, 20 a day for the site.
- **Custom domain later**, not now. When it comes, only `MAILBOX_FROM` changes (and the key can be restricted to that domain).
- The key exists already (sending access only). Nobody asks for it in chat; `npm run setup-env` reads it with a hidden prompt and `npm run env:push` sends it to Vercel.

## Minimum scopes

| Credential | Minimum | Notes |
|---|---|---|
| `RESEND_API_KEY` | **Sending access** only (not Full access), restricted to one domain once a domain is verified | create a separate key per environment so one can be revoked alone |
| `GITHUB_TOKEN` | **Fine-grained personal access token**, resource owner `ellitellicity-commits`, repository access **"Public repositories (read-only)"**, **no** repository or account permissions added; expiry ≤ 1 year | it can only read what is already public. Never a classic token with `repo` scope. Private repos must never appear in the folder box |
| `UPSTASH_REDIS_REST_TOKEN` (only if added later) | the database's standard REST token, one database used only for this site | the read-only token is not enough (the limiter writes) |
| Vercel CLI login (for `env:push`) | the owner's own `vercel login`, on the owner's machine | no Vercel token is stored in the repo or in `.env.local` |

## Automation (built in Step 1)

### `npm run setup-env` (`scripts/setup-env.ts`)

- Reads the list of names, purposes and required environments from a small manifest (`scripts/env.manifest.ts`, names and descriptions only, no values).
- Refuses to run unless `git check-ignore .env.local` confirms the file is ignored.
- Prompts for each variable with its purpose. **Secret prompts are hidden** (no echo, nothing in shell history, because values are read from the terminal, not passed as arguments). Enter keeps an existing value; values are never printed back, only "set" or "not set".
- Light format checks (e.g. a Resend key starts with `re_`, a fine-grained GitHub token with `github_pat_`), without showing the value.
- Generates `RATE_LIMIT_SALT` locally if empty.
- Writes `.env.local` with file mode `600`.

### `npm run env:push` (`scripts/env-push.ts`)

- Pushes `.env.local` values to the linked Vercel project with the Vercel CLI (`vercel env add <NAME> <environment>`), **passing each value on stdin**, never as a command-line argument.
- Uses the manifest to choose environments (for example `MAILBOX_MODE=send` only to Production; `PHOTOS_SOURCE_DIR` never pushed).
- `--dry-run` lists the names and target environments only. Asks for confirmation before overwriting an existing Vercel value. Never prints values.
- Never sends a localhost `SITE_URL` (the local default) to Production: it skips it with a note, and the production URL is set in Vercel once it is known.
- The owner runs it on their own machine after `vercel login` and `vercel link`.

### Pre-commit secret scan (`scripts/secret-scan.ts`, a git pre-commit hook)

- Installed by `npm install` through `simple-git-hooks`.
- Uses `gitleaks protect --staged` when gitleaks is installed; otherwise a built-in scan of the staged diff.
- Blocks the commit when it finds: any staged `.env*` file other than `.env.example`; a non-empty value in `.env.example`; key patterns (`re_…`, `github_pat_…`, `ghp_…`, `AKIA…`, `-----BEGIN … PRIVATE KEY-----`, Upstash tokens); a phone number or email address in site content; a held-back photo name; the resume PDF. In `.svg` files the phone check skips shape data (`d`, `points`, `viewBox` and numeric `transform` values hold only coordinates, whose digit runs can look like a phone number); text, labels and every other attribute are still checked, and the email check always reads the full line ([#31](https://github.com/ellitellicity-commits/Portfolio-Forge/issues/31)).
- Reports the file and line only, never the matched value.
- A GitHub Actions job (`.github/workflows/checks.yml`) runs the same scan over every tracked file (`--all`) on every PR, so a skipped hook is still caught. The same workflow runs the build, the unit tests and the Playwright smoke tests, with no secrets.
- Besides the list above, it also blocks a `.blend` file, `references/` and `Portfolio Pictures/` files, original `Screenshot …` files, `.pem`/`.key`/`.p12` files, and a secret variable assigned a literal value (`RESEND_API_KEY=…`). Code that only reads a variable is fine.

### Tests for the automation

- `setup-env` runs against a throwaway file (`--file`), with answers piped in. The tests check mode `600`, that a generated salt and the suggested sender are written, that a second run keeps values, and that no value is ever printed.
- `env:push` runs against a fake Vercel CLI (`PF_VERCEL_BIN`) in a throwaway linked folder (`PF_ROOT`). The tests check that each value arrives on stdin and never as an argument, that `PHOTOS_SOURCE_DIR` is never pushed, and that a localhost `SITE_URL` never reaches Production.
- The pre-commit scan is tested in a temporary git repository with a harmless fake key, and the test checks the value is not printed.
