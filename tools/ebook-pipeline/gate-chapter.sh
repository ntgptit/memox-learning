#!/usr/bin/env bash
# End-to-end Gate 5A/5B chain for chapters of Book N:
#   verify (5A, strict zero-warnings by default) -> deploy (5B) -> audio -> live -> interactions
#
# Usage:
#   EBOOK_WORKSPACE=<external dir> EBOOK_TARGET_PROJECT=<ref> [EBOOK_REPO=<repo>] [FFPROBE=ffprobe] \
#     bash tools/ebook-pipeline/gate-chapter.sh --book N --chapters "1 2 ..."
#       [--steps verify,deploy,audio,live,interactions] [--base-url URL] [--dry-run]
#       [--publish-book] [--min-template-version V] [--allow-missing cdX-track-NN[,...]]
#       [--allow-warnings] [--log-dir DIR]
#
# --dry-run runs ONLY non-mutating steps (verify, deploy --dry-run, audio check) and refuses live/interactions.
set -uo pipefail
set -f

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEFAULT_REPO="$(cd "$HERE/../.." && pwd)"

# Resolve relative env overrides to absolute paths BEFORE any cd (B06).
abs_if_set() {
  if [ -n "${1:-}" ]; then
    node --input-type=module -e "import path from 'node:path'; console.log(path.resolve(process.argv[1]))" "$1"
  fi
}

EBOOK_REPO="$(abs_if_set "${EBOOK_REPO:-$DEFAULT_REPO}")"
[ -n "${EBOOK_WORKSPACE:-}" ] && EBOOK_WORKSPACE="$(abs_if_set "$EBOOK_WORKSPACE")" && export EBOOK_WORKSPACE
[ -n "${EBOOK_BOOKS_JSON:-}" ] && EBOOK_BOOKS_JSON="$(abs_if_set "$EBOOK_BOOKS_JSON")" && export EBOOK_BOOKS_JSON
[ -n "${EBOOK_ADMIN_ENV:-}" ] && EBOOK_ADMIN_ENV="$(abs_if_set "$EBOOK_ADMIN_ENV")" && export EBOOK_ADMIN_ENV
[ -n "${EBOOK_SUPABASE_ENV:-}" ] && EBOOK_SUPABASE_ENV="$(abs_if_set "$EBOOK_SUPABASE_ENV")" && export EBOOK_SUPABASE_ENV
FFPROBE="${FFPROBE:-ffprobe}"
export EBOOK_REPO FFPROBE

need_val() {
  [ $# -ge 2 ] && [ -n "$2" ] && [[ "$2" != --* ]] || { echo "flag $1 requires a value" >&2; exit 2; }
}

BOOK=""; CHAPTERS_RAW=""; STEPS_RAW=""; STEPS_EXPLICIT=0; BASE_URL=""; DRY=0; PUBLISH_BOOK=0; MINTPL=""; ALLOW_MISSING=""; ALLOW_WARNINGS=0; LOG_DIR=""
while [ $# -gt 0 ]; do
  case "$1" in
    --book) need_val "$@"; BOOK="$2"; shift 2 ;;
    --chapters) need_val "$@"; CHAPTERS_RAW="$2"; shift 2 ;;
    --steps) need_val "$@"; STEPS_RAW="$2"; STEPS_EXPLICIT=1; shift 2 ;;
    --base-url) need_val "$@"; BASE_URL="$2"; shift 2 ;;
    --dry-run) DRY=1; shift ;;
    --publish-book) PUBLISH_BOOK=1; shift ;;
    --min-template-version) need_val "$@"; MINTPL="$2"; shift 2 ;;
    --allow-missing) need_val "$@"; ALLOW_MISSING="$2"; shift 2 ;;
    --allow-warnings) ALLOW_WARNINGS=1; shift ;;
    --log-dir) need_val "$@"; LOG_DIR="$(abs_if_set "$2")"; shift 2 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

[[ "$BOOK" =~ ^[0-9]+$ ]] || { echo "--book <N> is required (positive integer from books.json)" >&2; exit 2; }
if [ -z "$STEPS_RAW" ]; then
  if [ "$DRY" -eq 1 ]; then STEPS_RAW="verify,deploy,audio"; else STEPS_RAW="verify,deploy,audio,live,interactions"; fi
fi

# Parse book metadata, chapters (base-10), steps, and per-chapter --allow-missing safely via Node (B06, B07, B08, B23).
META_OUT="$(cd "$HERE" && node --input-type=module -e "
import fs from 'node:fs'
import path from 'node:path'
import { assertOutsideRepo, getBook, readTrackMap } from './books.mjs'

const [bookArg, chaptersRaw, stepsRaw, dryFlag, allowMissingRaw, logDirArg] = process.argv.slice(1)
const b = getBook(bookArg)
const dry = dryFlag === '1'

const validSteps = ['verify', 'deploy', 'audio', 'live', 'interactions']
const stepTokens = stepsRaw.split(',').map((s) => s.trim())
if (stepTokens.length === 0 || stepTokens.some((s) => !s || !validSteps.includes(s))) {
  console.error('invalid --steps list: ' + JSON.stringify(stepsRaw))
  process.exit(2)
}
const steps = [...new Set(stepTokens)]
if (dry && steps.some((s) => s === 'live' || s === 'interactions')) {
  console.error('--dry-run refuses mutating steps (live, interactions); pass only verify,deploy,audio')
  process.exit(2)
}

// Reject empty comma-separated fields such as '1,,2', ',1', '1,' or ',' (B07).
const chTokens = []
if (chaptersRaw.includes(',')) {
  const parts = chaptersRaw.split(',')
  for (const part of parts) {
    const sub = part.trim().split(/\s+/).filter(Boolean)
    if (sub.length === 0) {
      console.error('empty chapter item in --chapters list: ' + JSON.stringify(chaptersRaw))
      process.exit(2)
    }
    chTokens.push(...sub)
  }
} else {
  chTokens.push(...chaptersRaw.trim().split(/\s+/).filter(Boolean))
}
if (chTokens.length === 0) {
  console.error('--chapters requires at least one chapter number')
  process.exit(2)
}
const chapters = []
for (const tok of chTokens) {
  if (!/^\d+$/.test(tok)) {
    console.error('invalid chapter token: ' + tok)
    process.exit(2)
  }
  const n = Number.parseInt(tok, 10)
  if (!Number.isInteger(n) || n < 1 || n > b.chapterCount) {
    console.error('chapter out of range (1..' + b.chapterCount + '): ' + tok)
    process.exit(2)
  }
  if (!chapters.includes(n)) chapters.push(n)
}

const allowKeys = allowMissingRaw ? allowMissingRaw.split(',').map((s) => s.trim()).filter(Boolean) : []
const perChapterAllow = {}
if (allowKeys.length > 0) {
  const tm = readTrackMap(b)
  for (const k of allowKeys) {
    const row = (tm.tracks ?? []).find((t) => t.trackKey === k && t.file === null && chapters.includes(t.chapter))
    if (!row) {
      console.error('--allow-missing ' + k + ' does not match a file:null track in selected chapters [' + chapters.join(',') + ']')
      process.exit(2)
    }
    perChapterAllow[row.chapter] = [...(perChapterAllow[row.chapter] ?? []), k]
  }
}

assertOutsideRepo(b.dir, 'book workDir')
const effectiveLogDir = logDirArg || path.join(b.dir, 'gate', 'runs')
assertOutsideRepo(effectiveLogDir, 'gate log dir')

console.log(b.dir)
console.log(String(b.chapterCount))
console.log(chapters.join(' '))
console.log(steps.join(','))
console.log(JSON.stringify(perChapterAllow))
" "$BOOK" "$CHAPTERS_RAW" "$STEPS_RAW" "$DRY" "$ALLOW_MISSING" "$LOG_DIR")" || exit 2
mapfile -t META <<< "$META_OUT"

WORK="${META[0]}"
MAXCH="${META[1]}"
read -ra CHAPTER_ARR <<< "${META[2]}"
STEPS="${META[3]}"
PER_CH_ALLOW_JSON="${META[4]}"

[ -n "$BASE_URL" ] && export EBOOK_BASE_URL="$BASE_URL"
[ -d "$WORK" ] || { echo "missing book workspace dir: $WORK" >&2; exit 2; }
if [ -z "$LOG_DIR" ]; then LOG_DIR="$WORK/gate/runs/$(date -u +%Y%m%dT%H%M%SZ)"; fi
mkdir -p "$LOG_DIR"
SUMMARY="$LOG_DIR/summary.tsv"
printf 'chapter\tstep\tstatus\texit\tlog\n' > "$SUMMARY"
echo "gate-chapter: book $BOOK (max $MAXCH), chapters [${CHAPTER_ARR[*]}], steps $STEPS, dry-run $DRY, base ${BASE_URL:-default}, logs $LOG_DIR"
echo "EBOOK_REPO=$EBOOK_REPO FFPROBE=$FFPROBE"

has_step() { case ",$STEPS," in *",$1,"*) return 0 ;; *) return 1 ;; esac; }
chapter_allow_missing() {
  node --input-type=module -e "const m = JSON.parse(process.argv[1]); console.log((m[process.argv[2]] ?? []).join(','))" "$PER_CH_ALLOW_JSON" "$1"
}

FAILED=0
EXECUTED=0

run_step() {
  local n="$1" step="$2"; shift 2
  EXECUTED=$((EXECUTED + 1))
  local log; log="$LOG_DIR/ch$(printf %02d "$n")-$step.log"
  echo "=== ch$n $step"
  "$@" 2>&1 | tee "$log" | tail -n 3 | cut -c1-300
  local rc=$?
  if [ $rc -eq 0 ]; then
    printf '%s\t%s\tPASS\t0\t%s\n' "$n" "$step" "$log" >> "$SUMMARY"
    echo "--- ch$n $step PASS"
  else
    printf '%s\t%s\tFAIL\t%s\t%s\n' "$n" "$step" "$rc" "$log" >> "$SUMMARY"
    echo "--- ch$n $step FAIL (exit $rc), see $log"
    FAILED=1
  fi
  return $rc
}

cd "$HERE" || exit 2
for n in "${CHAPTER_ARR[@]}"; do
  u="$(printf 'unit-%02d' "$n")"
  ch_allow="$(chapter_allow_missing "$n")"
  ok=1
  if [ $ok -eq 1 ] && has_step verify; then
    vargs=(--experimental-strip-types --no-warnings verify-chapter.ts --book "$BOOK" --unit "$u")
    [ $ALLOW_WARNINGS -eq 0 ] && vargs+=(--strict-warnings)
    run_step "$n" verify node "${vargs[@]}" || ok=0
  fi
  if [ $ok -eq 1 ] && has_step deploy; then
    args=(deploy-chapter.mjs --book "$BOOK" --unit "$u")
    [ $PUBLISH_BOOK -eq 1 ] && args+=(--publish-book)
    [ -n "$MINTPL" ] && args+=(--min-template-version "$MINTPL")
    [ $DRY -eq 1 ] && args+=(--dry-run --out "$LOG_DIR/ch$(printf %02d "$n")-deploy-dry-run.json")
    run_step "$n" deploy node "${args[@]}" || ok=0
  fi
  if [ $ok -eq 1 ] && has_step audio; then
    audio_steps="check,upload,publish,attach"
    [ $DRY -eq 1 ] && audio_steps="check"
    args=(upload-and-attach-audio.mjs --book "$BOOK" --chapter "$n" --steps "$audio_steps")
    [ -n "$ch_allow" ] && args+=(--allow-missing "$ch_allow")
    run_step "$n" audio node "${args[@]}" || ok=0
  fi
  if [ $ok -eq 1 ] && has_step live; then
    args=(verify-live.mjs --book "$BOOK" --chapters "$n" --out-dir "$LOG_DIR/ch$(printf %02d "$n")-live")
    [ -n "$ch_allow" ] && args+=(--allow-missing "$ch_allow")
    run_step "$n" live node "${args[@]}" || ok=0
  fi
  if [ $ok -eq 1 ] && has_step interactions; then
    args=(verify-interactions.mjs --book "$BOOK" --chapters "$n" --out-dir "$LOG_DIR/ch$(printf %02d "$n")-interactions")
    [ -n "$ch_allow" ] && args+=(--allow-missing "$ch_allow")
    run_step "$n" interactions node "${args[@]}" || ok=0
  fi
  [ $ok -eq 1 ] || echo "ch$n: stopped at the first failed step"
done

echo "summary: $SUMMARY (executed $EXECUTED step(s))"
column -t -s $'\t' "$SUMMARY" 2>/dev/null || cat "$SUMMARY"
if [ "$EXECUTED" -eq 0 ]; then echo "GATE FAILED: zero steps executed" >&2; exit 1; fi
if [ $FAILED -ne 0 ]; then echo "GATE FAILED"; exit 1; fi
echo "GATE PASSED"
