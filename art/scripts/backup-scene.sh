#!/bin/bash
# Back up scene.blend: timestamped copies on this Mac (newest 10) and in Google Drive (newest 3).
# Runs hourly from a LaunchAgent (ASSETS.md, "Backups"; issue #32). Safe to run by hand at any time.
#
# - Skips a copy when the file has not changed since the last copy to that place.
# - If Google Drive is unavailable, or its last copy did not upload (Drive full or offline), still makes
#   the Mac copy and logs why.
# - Deletes only backups this script made: every copy it makes is written to a manifest, and pruning
#   touches only names listed there. Nothing else in either folder is ever deleted.
# - Prints and logs no account details.
#
# Overrides (for testing): PF_BACKUP_SRC, PF_BACKUP_LOCAL, PF_BACKUP_DRIVE (a folder inside Drive).

set -u
export PATH=/usr/bin:/bin:/usr/sbin:/sbin

SRC="${PF_BACKUP_SRC:-$HOME/Portfolio-Forge/scene.blend}"
LOCAL_DIR="${PF_BACKUP_LOCAL:-$HOME/Portfolio-Forge-Backups}"
KEEP_LOCAL=10
KEEP_DRIVE=3
STATE="$LOCAL_DIR/.backup-state"  # manifests, last hashes, lock (never synced anywhere)
LOG="$LOCAL_DIR/backup.log"

mkdir -p "$LOCAL_DIR" "$STATE" || exit 1

log() { printf '%s  %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*" >>"$LOG"; printf '%s\n' "$*"; }
sha() { shasum -a 256 "$1" | cut -d' ' -f1; }

# upload_status <file in Drive>: prints uploaded, uploading, error:<code> or unknown, from macOS's public
# cloud-file status (the same one Finder's cloud icons use).
upload_status() {
  osascript -l JavaScript -e '
    ObjC.import("Foundation");
    function run(argv) {
      const url = $.NSURL.fileURLWithPath(argv[0]);
      const get = (k) => { const v = Ref(), e = Ref(); return url.getResourceValueForKeyError(v, $[k], e) ? v[0] : undefined; };
      const yes = (k) => { const v = get(k); return v !== undefined && ObjC.unwrap(v) === true; };
      if (!yes("NSURLIsUbiquitousItemKey")) return "unknown";      // not a cloud file
      const err = get("NSURLUbiquitousItemUploadingErrorKey");
      if (err && !err.isNil()) return "error:" + err.code;
      if (yes("NSURLUbiquitousItemIsUploadedKey")) return "uploaded";
      return "uploading";                                           // queued or in progress
    }' "$1" 2>/dev/null || echo unknown
}

# One run at a time.
LOCK="$STATE/lock"
if ! mkdir "$LOCK" 2>/dev/null; then
  # A lock older than 2 hours is left over from a crash.
  if [ -n "$(find "$LOCK" -maxdepth 0 -mmin +120 2>/dev/null)" ]; then rmdir "$LOCK" && mkdir "$LOCK" || exit 1
  else log "skip: another backup run is in progress"; exit 0; fi
fi
trap 'rmdir "$LOCK" 2>/dev/null' EXIT

# Keep the log short.
if [ -f "$LOG" ] && [ "$(wc -l <"$LOG")" -gt 2000 ]; then tail -n 1000 "$LOG" >"$LOG.tmp" && mv "$LOG.tmp" "$LOG"; fi

if [ ! -f "$SRC" ]; then log "skip: $(basename "$SRC") not found (nothing saved yet)"; exit 0; fi

base="$(basename "$SRC")"; stem="${base%.*}"; ext="${base##*.}"
stamp="$(date '+%Y-%m-%d_%H-%M-%S')"
name="${stem}_${stamp}.${ext}"

# prune <dir> <manifest> <keep>: delete the oldest copies this script made, past the newest <keep>.
prune() {
  local dir="$1" manifest="$2" keep="$3" n
  [ -f "$manifest" ] || return 0
  # Drop entries whose file is already gone, then sort (timestamped names sort by time).
  : >"$manifest.tmp"
  while IFS= read -r f; do [ -n "$f" ] && [ -f "$dir/$f" ] && printf '%s\n' "$f" >>"$manifest.tmp"; done <"$manifest"
  sort -u "$manifest.tmp" -o "$manifest.tmp"
  n=$(wc -l <"$manifest.tmp" | tr -d ' ')
  if [ "$n" -gt "$keep" ]; then
    head -n $((n - keep)) "$manifest.tmp" | while IFS= read -r f; do
      case "$f" in */*|.*|'') continue ;; esac          # plain file names only
      rm -f -- "$dir/$f" && log "pruned: $f"
    done
    tail -n "$keep" "$manifest.tmp" >"$manifest"
  else
    mv "$manifest.tmp" "$manifest"
  fi
  rm -f "$manifest.tmp"
}

# ---------- Mac copy ----------
cur="$(sha "$SRC")" || { log "error: could not read $base"; exit 1; }
last_local="$(cat "$STATE/last-local-$stem" 2>/dev/null || true)"
local_copy=""
if [ "$cur" = "$last_local" ]; then
  log "mac: unchanged, skipped"
  local_copy="$(tail -n 1 "$STATE/manifest-local-$stem" 2>/dev/null || true)"
  [ -n "$local_copy" ] && local_copy="$LOCAL_DIR/$local_copy"
else
  tmp="$STATE/partial-$stem"
  cp -p "$SRC" "$tmp" || { log "error: mac copy failed"; rm -f "$tmp"; exit 1; }
  # If Blender was saving during the copy, the hashes differ: try again next hour.
  if [ "$(sha "$tmp")" != "$cur" ] || [ "$(sha "$SRC")" != "$cur" ]; then
    rm -f "$tmp"; log "skip: $base changed during the copy, will retry next run"; exit 0
  fi
  mv "$tmp" "$LOCAL_DIR/$name" || { log "error: mac copy failed"; exit 1; }
  printf '%s\n' "$name" >>"$STATE/manifest-local-$stem"
  printf '%s\n' "$cur" >"$STATE/last-local-$stem"
  local_copy="$LOCAL_DIR/$name"
  log "mac: saved $name"
fi
prune "$LOCAL_DIR" "$STATE/manifest-local-$stem" "$KEEP_LOCAL"

# ---------- Google Drive copy ----------
drive_dir="${PF_BACKUP_DRIVE:-}"
if [ -z "$drive_dir" ]; then
  roots=()
  for d in "$HOME"/Library/CloudStorage/GoogleDrive-*/"My Drive"; do [ -d "$d" ] && roots+=("$d"); done
  if [ "${#roots[@]}" -eq 0 ]; then log "drive: skipped, Google Drive is not set up on this Mac"; exit 0; fi
  if [ "${#roots[@]}" -gt 1 ]; then log "drive: skipped, more than one Google account is connected (set PF_BACKUP_DRIVE)"; exit 0; fi
  drive_dir="${roots[0]}/Portfolio-Forge-Backups"
fi
if ! pgrep -xq "Google Drive"; then log "drive: skipped, the Google Drive app is not running"; exit 0; fi
if [ -z "$local_copy" ] || [ ! -f "$local_copy" ]; then log "drive: skipped, no Mac copy to send"; exit 0; fi

last_drive="$(cat "$STATE/last-drive-$stem" 2>/dev/null || true)"
if [ "$cur" = "$last_drive" ]; then
  log "drive: unchanged, skipped"
else
  mkdir -p "$drive_dir" 2>/dev/null || { log "drive: skipped, the Drive folder is not available"; exit 0; }
  # The Drive folder reports the Mac's disk space, not Drive's, so a full Drive shows up as an upload
  # that fails. Before adding a copy, check that the previous one reached Google.
  prev="$(tail -n 1 "$STATE/manifest-drive-$stem" 2>/dev/null || true)"
  if [ -n "$prev" ] && [ -f "$drive_dir/$prev" ]; then
    case "$(upload_status "$drive_dir/$prev")" in
      uploaded) ;;
      uploading) log "drive: skipped, the previous copy is still uploading"; exit 0 ;;
      error*) log "drive: skipped, the previous copy failed to upload (Drive may be full or offline)"; exit 0 ;;
      *) log "drive: skipped, could not read the previous copy's upload status"; exit 0 ;;
    esac
  fi
  dname="$(basename "$local_copy")"
  if cp -p "$local_copy" "$drive_dir/$dname" && [ "$(sha "$drive_dir/$dname")" = "$cur" ]; then
    printf '%s\n' "$dname" >>"$STATE/manifest-drive-$stem"
    printf '%s\n' "$cur" >"$STATE/last-drive-$stem"
    log "drive: saved $dname"
  else
    rm -f -- "$drive_dir/$dname"; log "drive: skipped, the copy failed"; exit 0
  fi
fi
prune "$drive_dir" "$STATE/manifest-drive-$stem" "$KEEP_DRIVE"
exit 0
