#!/usr/bin/env bash
# End-to-end Gate 5A/5B chain for chapters of Book N:
#   verify (5A) -> deploy (5B) -> audio (check, upload, publish, attach) -> live -> interactions
#
# Usage:
#   EBOOK_WORKSPACE=<external dir with books.json> [EBOOK_REPO=<repo>] [FFPROBE=ffprobe] \
#     bash tools/ebook-pipeline/gate-chapter.sh --book N --chapters "1 2 ..."
#       [--steps verify,deploy,audio,live,interactions] [--base-url URL] [--dry-run]
#       [--publish-book] [--min-template-version V] [--allow-missing cdX-track-NN[,...]] [--log-dir DIR]
#
# Logs: <book.dir>/gate/runs/<UTC stamp>/chNN-<step>.log and summary.tsv (or --log-dir).
# Always keeps pipefail on so errors are never masked by pipes.
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEFAULT_REPO="$(cd "$HERE/../.." && pwd)"
EBOOK_REPO="${EBOOK_REPO:-$DEFAULT_REPO}"
FFPROBE="${FFPROBE:-ffprobe}"
export EBOOK_REPO FFPROBE

BOOK=""; CHAPTERS=""; STEPS="verify,deploy,audio,live,interactions"; BASE_URL=""; DRY=0; PUBLISH_BOOK=0; MINTPL=""; ALLOW_MISSING=""; LOG_DIR=""
while [ $# -gt 0 ]; do
  case "$1" in
    --book) BOOK="$2"; shift 2 ;;
    --chapters) CHAPTERS="$2"; shift 2 ;;
    --steps) STEPS="$2"; shift 2 ;;
    --base-url) BASE_URL="$2"; shift 2 ;;
    --dry-run) DRY=1; shift ;;
    --publish-book) PUBLISH_BOOK=1; shift ;;
    --min-template-version) MINTPL="$2"; shift 2 ;;
    --allow-missing) ALLOW_MISSING="$2"; shift 2 ;;
    --log-dir) LOG_DIR="$2"; shift 2 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

[[ "$BOOK" =~ ^[0-9]+$ ]] || { echo "--book <N> is required (positive integer from books.json)" >&2; exit 2; }
read -r WORK MAXCH < <(cd "$HERE" && node --input-type=module -e "import { getBook } from './books.mjs'; const b = getBook(process.argv[1]); console.log(b.dir, b.chapterCount)" "$BOOK") || { echo "books.json has no Book $BOOK (check EBOOK_WORKSPACE / EBOOK_BOOKS_JSON)" >&2; exit 2; }
[ -n "$CHAPTERS" ] || { echo '--chapters "1 2 ..." is required' >&2; exit 2; }
CHAPTERS="${CHAPTERS//,/ }"
for n in $CHAPTERS; do
  [[ "$n" =~ ^[0-9]+$ ]] && [ "$n" -ge 1 ] && [ "$n" -le "$MAXCH" ] || { echo "bad chapter: $n (expected 1..$MAXCH)" >&2; exit 2; }
done
for s in ${STEPS//,/ }; do
  case "$s" in verify|deploy|audio|live|interactions) ;; *) echo "unknown step: $s" >&2; exit 2 ;; esac
done

[ -n "$BASE_URL" ] && export EBOOK_BASE_URL="$BASE_URL"
[ -d "$WORK" ] || { echo "missing book workspace dir: $WORK" >&2; exit 2; }
if [ -z "$LOG_DIR" ]; then LOG_DIR="$WORK/gate/runs/$(date -u +%Y%m%dT%H%M%SZ)"; fi
mkdir -p "$LOG_DIR"
SUMMARY="$LOG_DIR/summary.tsv"
printf 'chapter\tstep\tstatus\texit\tlog\n' > "$SUMMARY"
echo "gate-chapter: book $BOOK, chapters [$CHAPTERS], steps $STEPS, dry-run $DRY, base ${BASE_URL:-default}, logs $LOG_DIR"
echo "EBOOK_REPO=$EBOOK_REPO FFPROBE=$FFPROBE"

has_step() { case ",$STEPS," in *",$1,"*) return 0 ;; *) return 1 ;; esac; }
FAILED=0

run_step() {
  local n="$1" step="$2"; shift 2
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
for n in $CHAPTERS; do
  u=$(printf "unit-%02d" "$n")
  ok=1
  if [ $ok -eq 1 ] && has_step verify; then
    run_step "$n" verify node --experimental-strip-types --no-warnings verify-chapter.ts --book "$BOOK" --unit "$u" || ok=0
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
    [ -n "$ALLOW_MISSING" ] && args+=(--allow-missing "$ALLOW_MISSING")
    run_step "$n" audio node "${args[@]}" || ok=0
  fi
  if [ $ok -eq 1 ] && has_step live; then
    args=(verify-live.mjs --book "$BOOK" --chapters "$n" --out-dir "$LOG_DIR/ch$(printf %02d "$n")-live")
    [ -n "$ALLOW_MISSING" ] && args+=(--allow-missing "$ALLOW_MISSING")
    run_step "$n" live node "${args[@]}" || ok=0
  fi
  if [ $ok -eq 1 ] && has_step interactions; then
    args=(verify-interactions.mjs --book "$BOOK" --chapters "$n" --out-dir "$LOG_DIR/ch$(printf %02d "$n")-interactions")
    [ -n "$ALLOW_MISSING" ] && args+=(--allow-missing "$ALLOW_MISSING")
    run_step "$n" interactions node "${args[@]}" || ok=0
  fi
  [ $ok -eq 1 ] || echo "ch$n: stopped at the first failed step"
done

echo "summary: $SUMMARY"
column -t -s $'\t' "$SUMMARY" 2>/dev/null || cat "$SUMMARY"
if [ $FAILED -ne 0 ]; then echo "GATE FAILED"; exit 1; fi
echo "GATE PASSED"
