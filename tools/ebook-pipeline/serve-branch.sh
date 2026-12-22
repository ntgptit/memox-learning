#!/usr/bin/env bash
# Serve a production build of a memox-learning worktree on localhost for live checks of unmerged branches.
# Guarantees:
#   - Physical realpath containment check (B05: resolves symlinks/junctions on repo, state, and dist)
#   - Ownership marker inside $OUT itself before --emptyOutDir; refuses symlinks/junctions
#   - Effective Vite env injection from EBOOK_SUPABASE_ENV + EBOOK_TARGET_PROJECT verification (B01)
#   - Exact child PID + outDir + port + process creation timestamp ownership check (B04)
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

# Resolve physical paths (including symlinks/junctions) and enforce EB8 outside-repo containment for BOTH state and dist (B05).
RESOLVED_OUT="$(node --input-type=module -e "
import fs from 'node:fs'
import path from 'node:path'

function realOrResolved(targetPath) {
  const abs = path.resolve(targetPath)
  const missing = []
  let cur = abs
  while (!fs.existsSync(cur)) {
    const parent = path.dirname(cur)
    if (parent === cur) return abs
    missing.unshift(path.basename(cur))
    cur = parent
  }
  const realBase = fs.realpathSync(cur)
  return missing.length ? path.join(realBase, ...missing) : realBase
}

function isSubPath(child, parent) {
  const norm = (p) => (process.platform === 'win32' ? p.toLowerCase() : p)
  const rel = path.relative(norm(parent), norm(child))
  return rel === '' || (rel !== '..' && !rel.startsWith('..' + path.sep) && !rel.startsWith('../') && !path.isAbsolute(rel))
}

function lstatOrNull(p) {
  try {
    return fs.lstatSync(p)
  } catch {
    return null
  }
}

const repo = fs.realpathSync(path.resolve(process.argv[1]))
const stateRaw = path.resolve(process.argv[2])
const stateLstat = lstatOrNull(stateRaw)
if (stateLstat?.isSymbolicLink()) {
  console.error('Refusing symlink/junction SERVE_STATE: ' + stateRaw)
  process.exit(2)
}
const stateReal = realOrResolved(stateRaw)
const distRaw = path.join(stateReal, 'dist')
const distLstat = lstatOrNull(distRaw)
if (distLstat?.isSymbolicLink()) {
  console.error('Refusing symlink/junction dist directory: ' + distRaw)
  process.exit(2)
}
const distReal = realOrResolved(distRaw)

if (isSubPath(stateReal, repo)) {
  console.error('EB8 violation: SERVE_STATE (' + stateReal + ') resolves inside SERVE_REPO (' + repo + ')')
  process.exit(2)
}
if (isSubPath(distReal, repo)) {
  console.error('EB8 violation: dist dir (' + distReal + ') resolves inside SERVE_REPO (' + repo + ')')
  process.exit(2)
}
console.log(repo)
console.log(stateReal)
console.log(distReal)
" "$RAW_REPO" "$RAW_STATE")" || exit 2
mapfile -t RESOLVED <<< "$RESOLVED_OUT"

SERVE_REPO="${RESOLVED[0]}"
STATE="${RESOLVED[1]}"
OUT="${RESOLVED[2]}"
DIST_MARKER="$OUT/.memox-ebook-serve-dist"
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

proc_meta() {
  local pid="$1"
  [[ "$pid" =~ ^[0-9]+$ ]] || return 1
  if command -v powershell.exe >/dev/null 2>&1; then
    powershell.exe -NoProfile -Command "\$p = Get-CimInstance Win32_Process -Filter 'ProcessId=$pid' -ErrorAction SilentlyContinue; if (\$p) { Write-Output (\$p.CreationDate.ToUniversalTime().ToString('o') + '|' + \$p.CommandLine) }" 2>/dev/null | tr -d '\r'
  else
    local lstart args
    lstart="$(ps -o lstart= -p "$pid" 2>/dev/null | xargs || true)"
    args="$(ps -o args= -p "$pid" 2>/dev/null || true)"
    [ -n "$args" ] && printf '%s|%s\n' "$lstart" "$args"
  fi
}

is_owned_pid() {
  local pid="$1"
  local expected_creation="${2:-}"
  [[ "$pid" =~ ^[0-9]+$ ]] || return 1
  # B04: NEVER treat an empty creationDate as a wildcard; refuse ownership verification without verified creation identity.
  [ -n "$expected_creation" ] || return 1
  local info; info="$(proc_meta "$pid")"
  [ -n "$info" ] || return 1
  node --input-type=module - "$info" "$SERVE_PORT" "$OUT" "$expected_creation" <<'EOF'
const [info, expectedPort, expectedOut, expectedCreation] = process.argv.slice(2)
const sep = info.indexOf('|')
if (sep === -1) process.exit(1)
const created = info.slice(0, sep).trim()
const cmd = info.slice(sep + 1)
if (!expectedCreation || !created || created !== expectedCreation) process.exit(1)
const norm = (s) => (process.platform === 'win32' ? s.replace(/\\/g, '/').toLowerCase() : s)
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const nCmd = norm(cmd)
const nOut = norm(expectedOut)
const hasVite = nCmd.includes('vite')
const hasPreview = /(^|\s)preview(\s|$)/.test(nCmd)
const hasPort = new RegExp('(^|\\s)--port(?:=|\\s+)' + esc(expectedPort) + '(?:\\s|$)').test(nCmd)
const hasOut = new RegExp('(^|\\s)--outdir(?:=|\\s+)(?:"' + esc(nOut) + '"|\'' + esc(nOut) + '\'|' + esc(nOut) + ')(?:\\s|$)', 'i').test(nCmd)
process.exit(hasVite && hasPreview && hasPort && hasOut ? 0 : 1)
EOF
}

kill_owned_pid() {
  local pid="$1"
  local expected_creation="${2:-}"
  if ! is_owned_pid "$pid" "$expected_creation"; then
    echo "refusing to kill PID $pid: process is not our owned vite preview (port=$SERVE_PORT, outDir=$OUT)" >&2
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
  # Verify $OUT is not a symlink and owns its marker BEFORE --emptyOutDir (B05).
  if [ -L "$OUT" ]; then
    echo "refusing to build into symlink/junction $OUT" >&2
    exit 2
  fi
  if [ -d "$OUT" ] && [ -n "$(ls -A "$OUT" 2>/dev/null)" ] && [ ! -f "$DIST_MARKER" ]; then
    echo "refusing to empty non-empty $OUT without ownership marker $DIST_MARKER" >&2
    exit 2
  fi

  local sha; sha="$(git -C "$SERVE_REPO" rev-parse --short HEAD)"
  local full_sha; full_sha="$(git -C "$SERVE_REPO" rev-parse HEAD)"
  local env_file="${EBOOK_SUPABASE_ENV:-$WEB/.env.local}"
  [ -f "$env_file" ] || { echo "missing Supabase env file: $env_file" >&2; exit 2; }

  echo "building $SERVE_REPO @ $sha -> $OUT (env: $env_file)"
  local before; before="$(git -C "$SERVE_REPO" status --porcelain)"

  # Run vite build via Node so VITE_* variables from EBOOK_SUPABASE_ENV are ACTUALLY injected into Vite's process.env
  # (overriding apps/web/.env.local) and the exact effective VITE_SUPABASE_URL is attested in build.json (B01).
  node --input-type=module -e "
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const [webDir, viteBin, outDir, envFile, repo, fullSha, port, buildJsonPath, distMarker] = process.argv.slice(1)
const parsed = {}
for (const raw of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const line = raw.trim()
  if (!line || line.startsWith('#')) continue
  const eq = line.indexOf('=')
  if (eq > 0) {
    let val = line.slice(eq + 1).trim()
    if ((val.startsWith('\"') && val.endsWith('\"')) || (val.startsWith(\"'\") && val.endsWith(\"'\"))) val = val.slice(1, -1)
    parsed[line.slice(0, eq).trim()] = val
  }
}
if (!parsed.VITE_SUPABASE_URL || !parsed.VITE_SUPABASE_PUBLISHABLE_KEY) {
  console.error(envFile + ' must define VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY')
  process.exit(2)
}
const urlObj = new URL(parsed.VITE_SUPABASE_URL)
const m = /^([a-z0-9-]+)\.supabase\.co$/i.exec(urlObj.hostname)
const actualRef = m ? m[1].toLowerCase() : urlObj.host.toLowerCase()
const targetRef = (process.env.EBOOK_TARGET_PROJECT ?? '').trim().toLowerCase()
if (targetRef && actualRef !== targetRef) {
  console.error('Refusing preview build: ' + envFile + ' targets ' + actualRef + ', but EBOOK_TARGET_PROJECT=' + targetRef)
  process.exit(2)
}

const buildEnv = { ...process.env }
for (const [k, v] of Object.entries(parsed)) {
  if (k.startsWith('VITE_')) buildEnv[k] = v
}
const res = spawnSync(process.execPath, [viteBin, 'build', '--outDir', outDir, '--emptyOutDir'], {
  cwd: webDir,
  env: buildEnv,
  stdio: 'inherit',
})
if (res.status !== 0) process.exit(res.status ?? 1)
fs.writeFileSync(distMarker, 'owned-by-serve-branch\n', 'utf8')
const data = {
  repo,
  commit: fullSha,
  outDir,
  port: Number(port),
  envFile: path.resolve(envFile),
  supabaseUrl: buildEnv.VITE_SUPABASE_URL,
  projectRef: actualRef,
  builtAt: new Date().toISOString(),
}
fs.writeFileSync(buildJsonPath, JSON.stringify(data, null, 2) + '\n', 'utf8')
console.log('build ok:', JSON.stringify(data))
" "$WEB" "$VITE" "$OUT" "$env_file" "$SERVE_REPO" "$full_sha" "$SERVE_PORT" "$STATE/build.json" "$DIST_MARKER"
  local rc=$?
  local after; after="$(git -C "$SERVE_REPO" status --porcelain)"
  if [ "$before" != "$after" ]; then
    echo "WARNING: vite build touched working tree files in $SERVE_REPO (not auto-reverted):" >&2
    diff <(printf '%s\n' "$before") <(printf '%s\n' "$after") >&2 || true
  fi
  [ "$rc" -eq 0 ] || { echo "build failed (exit $rc)" >&2; exit "$rc"; }
}

cmd_start() {
  need_repo
  [ -f "$OUT/index.html" ] || { echo "no build in $OUT; run: bash tools/ebook-pipeline/serve-branch.sh build" >&2; exit 2; }
  local existing; existing="$(port_pid)"
  if [ -n "$existing" ]; then
    echo "port $SERVE_PORT is already occupied by PID $existing; refusing to start or adopt unknown listener" >&2
    exit 1
  fi
  local launched_pid
  launched_pid="$(node --input-type=module -e "
import fs from 'node:fs'
import { spawn } from 'node:child_process'
const [webDir, viteBin, outDir, port, logPath] = process.argv.slice(1)
const logFd = fs.openSync(logPath, 'w')
const child = spawn(process.execPath, [viteBin, 'preview', '--outDir', outDir, '--port', port, '--strictPort', '--host', '127.0.0.1'], {
  cwd: webDir,
  detached: true,
  stdio: ['ignore', logFd, logFd],
})
child.unref()
fs.closeSync(logFd)
console.log(String(child.pid))
" "$WEB" "$VITE" "$OUT" "$SERVE_PORT" "$LOG")" || exit 1
  local launch_info; launch_info="$(proc_meta "$launched_pid" || true)"
  local launch_creation="${launch_info%%|*}"
  for _ in $(seq 1 60); do
    local listener; listener="$(port_pid)"
    if [ -n "$listener" ] && [ "$listener" = "$launched_pid" ] && answers; then
      if ! is_owned_pid "$launched_pid" "$launch_creation"; then
        echo "port $SERVE_PORT listener PID $listener failed ownership verification; aborting" >&2
        kill_owned_pid "$launched_pid" "$launch_creation" 2>/dev/null || true
        exit 1
      fi
      local info; info="$(proc_meta "$launched_pid")"
      local creation="${info%%|*}"
      node --input-type=module -e "
import fs from 'node:fs'
const [pid, port, outDir, creationDate, dst] = process.argv.slice(1)
fs.writeFileSync(dst, JSON.stringify({ pid: Number(pid), port: Number(port), outDir, creationDate, startedAt: new Date().toISOString() }, null, 2) + '\n', 'utf8')
" "$launched_pid" "$SERVE_PORT" "$OUT" "$creation" "$META"
      echo "serving http://localhost:$SERVE_PORT (owned PID $launched_pid, log $LOG)"
      return 0
    fi
    sleep 1
  done
  echo "server (PID $launched_pid) did not answer on $URL within 60 s; log:" >&2; tail -n 20 "$LOG" >&2
  kill_owned_pid "$launched_pid" "$launch_creation" 2>/dev/null || true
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
  local meta_out
  meta_out="$(node --input-type=module -e "
import fs from 'node:fs'
const m = JSON.parse(fs.readFileSync(process.argv[1], 'utf8'))
console.log(String(m.pid ?? ''))
console.log(String(m.creationDate ?? ''))
" "$META")" || exit 1
  mapfile -t META_FIELDS <<< "$meta_out"
  local pid="${META_FIELDS[0]:-}"
  local creation="${META_FIELDS[1]:-}"
  if [ -n "$pid" ]; then
    if [ -z "$creation" ]; then
      if [ -n "$(proc_meta "$pid" || true)" ]; then
        echo "refusing to kill PID $pid: missing creationDate in $META (cannot verify process identity)" >&2
        exit 1
      fi
      rm -f "$META"
      echo "recorded PID $pid is no longer running (stale metadata without creationDate removed)"
      return 0
    fi
    if is_owned_pid "$pid" "$creation"; then
      kill_owned_pid "$pid" "$creation" || exit 1
      rm -f "$META"
      sleep 1
      echo "stopped owned PID $pid"
    else
      rm -f "$META"
      echo "recorded PID $pid is no longer our vite preview (already stopped or PID reused)"
    fi
  else
    rm -f "$META"
  fi
}

cmd_status() {
  local rec_pid="none"
  local rec_creation=""
  if [ -f "$META" ]; then
    local meta_out
    meta_out="$(node --input-type=module -e "
import fs from 'node:fs'
const m = JSON.parse(fs.readFileSync(process.argv[1], 'utf8'))
console.log(String(m.pid ?? 'none'))
console.log(String(m.creationDate ?? ''))
" "$META")" || true
    mapfile -t META_FIELDS <<< "$meta_out"
    rec_pid="${META_FIELDS[0]:-none}"
    rec_creation="${META_FIELDS[1]:-}"
  fi
  local listener; listener="$(port_pid || true)"
  echo "recorded_pid: $rec_pid  listening_pid: ${listener:-none}  url: http://localhost:$SERVE_PORT"
  [ -f "$STATE/build.json" ] && echo "build: $(cat "$STATE/build.json")"
  if [ -n "$listener" ] && [ "$listener" = "$rec_pid" ] && [ -n "$rec_creation" ] && is_owned_pid "$listener" "$rec_creation" && answers; then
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
