// Used by scripts/compose-loading.ts and scripts/compose-outside-night.ts.
/**
 * A short fingerprint of a folder's art files, put on their URLs (`back.avif?v=1a2b3c4d`). The art
 * keeps its file names from build to build, so without it a browser or the service worker could
 * hand back last build's picture: the owner saw the old sign with no words on it while the new
 * page loaded (2026-12-13, #65). A changed picture gets a new URL, which no cache holds yet.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export function artVersion(...dirs: string[]): string {
  const h = createHash('sha256');
  for (const dir of dirs) {
    for (const f of readdirSync(dir).sort()) {
      const p = join(dir, f);
      if (!statSync(p).isFile()) continue;
      h.update(f);
      h.update(readFileSync(p));
    }
  }
  return h.digest('hex').slice(0, 8);
}
