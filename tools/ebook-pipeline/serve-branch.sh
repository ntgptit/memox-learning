#!/usr/bin/env bash
# Serve a production build of a memox-learning worktree on localhost for live checks of unmerged branches.
# Guarantees:
#   - Absolute resolved paths before cd, refuses building inside git (EB8)
#   - Ownership marker required before --emptyOutDir
#   - Never runs git checkout on tracked files (reports unexpected diffs only)
#   - Tracks owned child PID + command signature in preview.meta.json; refuses unknown port listeners
#
# Usage: bash tools/ebook-pipeline/serve-branch.sh build|start|stop|status|restart
#   SERVE_REPO   worktree to build (default: this memox-learning repo root)
#   SERVE_PORT   fixed port (default 4180) -> --base-url http://localhost:4180
#   SERVE_STATE  build & pid folder outside git (default: ${EBOOK_WORKSPACE:-${TMPDIR:-/tmp}/memox-ebook-serve}/.serve-${SERVE_PORT})
set -uo pipefail
set -f

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEFAULT_REPO="$(cd "$HERE/../.." && pwd)"
SERVE_PORT="${SERVE_PORT:-4180}"
[[ "$SERVE_PORT" =~ ^[0-9]+$ ]] && [ "$SERVE_PORT" -ge 1024 ] && [ "$SERVE_PORT" -le 65535 ] || { echo "invalid SERVE_PORT: $SERVE_PORT" >&2; exit 2; }

RAW_REPO="${SERVE_REPO:-$DEFAULT_REPO}"
RAW_BASE_STATE="${EBOOK_WORKSPACE:-${TMPDIR:-/tmp}/memox-ebook-serve}"
RAW_STATE="${SERVE_STATE:-$RAW_BASE_STATE/.serve-$SERVE_PORT}"

# Resolve absolute paths and enforce EB8 (SERVE_STATE must be outside SERVE_REPO) via Node once before any cd.
RESOLVED_OUT="$(node --input-type=module -e "
import fs from 'node:fs'
import path from 'node:path'
const repo = fs.realpathSync(path.resolve(process.argv[1]))
const state = path.resolve(process.argv[2])
const norm = (p) => (process.platform === 'win32' ? p.toLowerCase() : p)
const rel = path.relative(norm(repo), norm(state))
if (rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))) {
  console.error('EB8 violation: SERVE_STATE (' + state + ') must be outside SERVE_REPO (' + repo + ')')
  process.exit(2)
}
console.log(repo)
console.log(state)
" "$RAW_REPO" "$RAW_STATE")" || exit 2
mapfile -t RESOLVED <<< "$RESOLVED_OUT"

SERVE_REPO="${RESOLVED[0]}"
STATE="${RESOLVED[1]}"
OUT="$STATE/dist"
MARKER="$STATE/.memox-ebook-serve-dir"
META="$STATE/preview.meta.json"
LOG="$STATE/preview.log"
URL="http://127.0.0.1:$SERVE_PORT"
WEB="$SERVE_REPO/apps/web"
VITE="$WEB/node_modules/vite/bin/vite.js"
export SERVE_REPO SERVE_PORT

answers() { curl -s -o /dev/null -m 5 -w '%{http_code}' "$URL/" | grep -q '^200$'; }

port_pid() {
  if command -v lsof >/dev/null 2>&1; then
    lsof -tiTCP:"$SERVE_PORT" -sTCP:LISTEN 2>/dev/null | head -n 1
  elif command -v powershell.exe >/dev/null 2>&1; then
    powershell.exe -NoProfile -Command "Get-NetTCPConnection -LocalPort $SERVE_PORT -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty OwningProcess" 2>/dev/null | tr -d '\r\n'
  else
    ss -ltnp "sport = :$SERVE_PORT" 2>/dev/null | sed -n 's/.*pid=\([0-9]*\).*/\1/p' | head -n 1
  fi
}

is_owned_pid() {
  local pid="$1"
  [[ "$pid" =~ ^[0-9]+$ ]] || return 1
  if command -v powershell.exe >/dev/null 2>&1; then
    local cmd
    cmd="$(powershell.exe -NoProfile -Command "(Get-CimInstance Win32_Process -Filter \"ProcessId=$pid\" -ErrorAction SilentlyContinue).CommandLine" 2>/dev/null | tr -d '\r')"
    [[ "$cmd" == *vite* && "$cmd" == *preview* && "$cmd" == *"$SERVE_PORT"* ]]
  else
    local cmd
    cmd="$(ps -o args= -p "$pid" 2>/dev/null || true)"
    [[ "$cmd" == *vite* && "$cmd" == *preview* && "$cmd" == *"$SERVE_PORT"* ]]
  fi
}

kill_owned_pid() {
  local pid="$1"
  if ! is_owned_pid "$pid"; then
    echo "refusing to kill PID $pid: process is no longer our owned vite preview on port $SERVE_PORT" >&2
    return 1
  fi
  if command -v taskkill >/dev/null 2>&1; then
    taskkill //PID "$pid" //T //F >/dev/null 2>&1 || kill "$pid" 2>/dev/null
  else
    kill "$pid" 2>/dev/null
  fi
}

need_repo() {
  [ -f "$VITE" ] || { echo "no vite at $VITE (SERVE_REPO must be a worktree with node_modules)" >&2; exit 2; }
}

cmd_build() {
  need_repo
  mkdir -p "$STATE"
  if [ -d "$OUT" ] && [ -n "$(ls -A "$OUT" 2>/dev/null)" ] && [ ! -f "$MARKER" ]; then
    echo "refusing to empty non-empty $OUT without ownership marker $MARKER" >&2
    exit 2
  fi
  touch "$MARKER"
  local sha; sha="$(git -C "$SERVE_REPO" rev-parse --short HEAD)"
  echo "building $SERVE_REPO @ $sha -> $OUT"
  local before; before="$(git -C "$SERVE_REPO" status --porcelain)"
  ( cd "$WEB" && node "$VITE" build --outDir "$OUT" --emptyOutDir ) 2>&1 | tail -n 5
  local rc=${PIPESTATUS[0]}
  local after; after="$(git -C "$SERVE_REPO" status --porcelain)"
  if [ "$before" != "$after" ]; then
    echo "WARNING: vite build touched working tree files in $SERVE_REPO (not auto-reverted):" >&2
    diff <(printf '%s\n' "$before") <(printf '%s\n' "$after") >&2 || true
  fi
  [ "$rc" -eq 0 ] || { echo "build failed (exit $rc)" >&2; exit 1; }
  local full_sha; full_sha="$(git -C "$SERVE_REPO" rev-parse HEAD)"
  local env_file="${EBOOK_SUPABASE_ENV:-$WEB/.env.local}"
  node --input-type=module -e "
import fs from 'node:fs'
const [repo, commit, outDir, port, envFile, dst] = process.argv.slice(1)
let supabaseUrl = null
if (fs.existsSync(envFile)) {
  for (const raw of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = /^VITE_SUPABASE_URL=(.+)$/.exec(raw.trim())
    if (m) supabaseUrl = m[1].trim()
  }
}
const data = { repo, commit, outDir, port: Number(port), supabaseUrl, builtAt: new Date().toISOString() }
fs.writeFileSync(dst, JSON.stringify(data, null, 2) + '\n', 'utf8')
console.log('build ok:', JSON.stringify(data))
" "$SERVE_REPO" "$full_sha" "$OUT" "$SERVE_PORT" "$env_file" "$STATE/build.json"
}

cmd_start() {
  need_repo
  [ -f "$OUT/index.html" ] || { echo "no build in $OUT; run: bash tools/ebook-pipeline/serve-branch.sh build" >&2; exit 2; }
  local existing; existing="$(port_pid)"
  if [ -n "$existing" ]; then
    echo "port $SERVE_PORT is already occupied by PID $existing; refusing to start or adopt unknown listener" >&2
    exit 1
  fi
  ( cd "$WEB" && exec nohup node "$VITE" preview --outDir "$OUT" --port "$SERVE_PORT" --strictPort --host 127.0.0.1 > "$LOG" 2>&1 ) &
  local child_pid=$!
  for _ in $(seq 1 60); do
    local listener; listener="$(port_pid)"
    if [ -n "$listener" ] && answers; then
      if ! is_owned_pid "$listener"; then
        echo "port $SERVE_PORT answered by unowned PID $listener; aborting" >&2
        kill_owned_pid "$child_pid" 2>/dev/null || true
        exit 1
      fi
      node --input-type=module -e "
import fs from 'node:fs'
const [pid, port, outDir, dst] = process.argv.slice(1)
fs.writeFileSync(dst, JSON.stringify({ pid: Number(pid), port: Number(port), outDir, startedAt: new Date().toISOString() }, null, 2) + '\n', 'utf8')
" "$listener" "$SERVE_PORT" "$OUT" "$META"
      echo "serving http://localhost:$SERVE_PORT (owned PID $listener, log $LOG)"
      return 0
    fi
    sleep 1
  done
  echo "server did not answer on $URL within 60 s; log:" >&2; tail -n 20 "$LOG" >&2
  kill_owned_pid "$child_pid" 2>/dev/null || true
  exit 1
}

cmd_stop() {
  if [ ! -f "$META" ]; then
    local p; p="$(port_pid)"
    if [ -n "$p" ]; then
      echo "no $META found, but port $SERVE_PORT is occupied by PID $p; refusing to kill unowned process" >&2
      exit 1
    fi
    echo "nothing to stop"
    return 0
  fi
  local pid
  pid="$(node --input-type=module -e "import fs from 'node:fs'; console.log(JSON.parse(fs.readFileSync(process.argv[1],'utf8')).pid ?? '')" "$META")"
  rm -f "$META"
  if [ -n "$pid" ]; then
    if is_owned_pid "$pid"; then
      kill_owned_pid "$pid" || exit 1
      sleep 1
      echo "stopped owned PID $pid"
    else
      echo "recorded PID $pid is no longer our vite preview (already stopped)"
    fi
  fi
}

cmd_status() {
  local rec_pid="none"
  [ -f "$META" ] && rec_pid="$(node --input-type=module -e "import fs from 'node:fs'; console.log(JSON.parse(fs.readFileSync(process.argv[1],'utf8')).pid ?? 'none')" "$META")"
  local listener; listener="$(port_pid || true)"
  echo "recorded_pid: $rec_pid  listening_pid: ${listener:-none}  url: http://localhost:$SERVE_PORT"
  [ -f "$STATE/build.json" ] && echo "build: $(cat "$STATE/build.json")"
  if [ -n "$listener" ] && is_owned_pid "$listener" && answers; then
    echo "answers: yes (owned)"
  else
    echo "answers: no (or unowned)"
    exit 1
  fi
}

case "${1:-}" in
  build) cmd_build ;;
  start) cmd_start ;;
  stop) cmd_stop ;;
  status) cmd_status ;;
  restart) cmd_stop && cmd_start ;;
  *) echo "usage: bash tools/ebook-pipeline/serve-branch.sh build|start|stop|status|restart" >&2; exit 2 ;;
esac
