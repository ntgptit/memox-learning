#!/usr/bin/env bash
# Serve a production build of a memox-learning worktree on localhost for live checks of unmerged branches.
# Vercel deploys main only (docs/runbooks/vercel-setup.md).
#
# Usage: bash tools/ebook-pipeline/serve-branch.sh build|start|stop|status|restart
#   SERVE_REPO   worktree to build (default: this memox-learning repo root)
#   SERVE_PORT   fixed port (default 4180) -> --base-url http://localhost:4180
#   SERVE_STATE  build & pid folder outside git (default: ${EBOOK_WORKSPACE:-${TMPDIR:-/tmp}/memox-ebook-serve}/.serve-${SERVE_PORT})
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEFAULT_REPO="$(cd "$HERE/../.." && pwd)"
SERVE_REPO="${SERVE_REPO:-$DEFAULT_REPO}"
SERVE_PORT="${SERVE_PORT:-4180}"
BASE_STATE="${EBOOK_WORKSPACE:-${TMPDIR:-/tmp}/memox-ebook-serve}"
STATE="${SERVE_STATE:-$BASE_STATE/.serve-$SERVE_PORT}"
OUT="$STATE/dist"
PIDFILE="$STATE/preview.pid"
LOG="$STATE/preview.log"
URL="http://localhost:$SERVE_PORT"
WEB="$SERVE_REPO/apps/web"
VITE="$WEB/node_modules/vite/bin/vite.js"
export SERVE_REPO SERVE_PORT

answers() { curl -s -o /dev/null -m 5 -w '%{http_code}' "$URL/" | grep -q '^200$'; }
port_pid() {
  if command -v lsof >/dev/null 2>&1; then
    lsof -tiTCP:"$SERVE_PORT" -sTCP:LISTEN 2>/dev/null | head -n 1
  else
    netstat -ano 2>/dev/null | tr -d '\r' | awk -v p=":$SERVE_PORT" '$2 ~ p"$" && $4 == "LISTENING" { print $5; exit }'
  fi
}
kill_proc() { taskkill //PID "$1" //T //F >/dev/null 2>&1 || kill "$1" 2>/dev/null; }

need_repo() {
  [ -f "$VITE" ] || { echo "no vite at $VITE (SERVE_REPO must be a worktree with node_modules)" >&2; exit 2; }
}

cmd_build() {
  need_repo
  mkdir -p "$STATE"
  local sha; sha="$(git -C "$SERVE_REPO" rev-parse --short HEAD)"
  echo "building $SERVE_REPO @ $sha -> $OUT"
  local before; before="$(git -C "$SERVE_REPO" status --porcelain)"
  ( cd "$WEB" && node "$VITE" build --outDir "$OUT" --emptyOutDir ) 2>&1 | tail -n 5
  local rc=${PIPESTATUS[0]}
  local f
  for f in $(git -C "$SERVE_REPO" status --porcelain | grep '^ M ' | cut -c4-); do
    if ! printf '%s\n' "$before" | grep -qxF " M $f" && git -C "$SERVE_REPO" diff --ignore-cr-at-eol --quiet -- "$f"; then
      git -C "$SERVE_REPO" checkout -- "$f" && echo "restored $f (line endings only)"
    elif ! printf '%s\n' "$before" | grep -qxF " M $f"; then
      echo "WARNING: the build changed $f in $SERVE_REPO (not only line endings)" >&2
    fi
  done
  [ "$rc" -eq 0 ] || { echo "build failed (exit $rc)" >&2; exit 1; }
  printf '{"repo":"%s","commit":"%s","builtAt":"%s"}\n' "$SERVE_REPO" "$(git -C "$SERVE_REPO" rev-parse HEAD)" "$(date -u +%FT%TZ)" > "$STATE/build.json"
  echo "build ok: $(cat "$STATE/build.json")"
}

cmd_start() {
  need_repo
  [ -f "$OUT/index.html" ] || { echo "no build in $OUT; run: bash tools/ebook-pipeline/serve-branch.sh build" >&2; exit 2; }
  if [ -n "$(port_pid)" ]; then echo "port $SERVE_PORT is taken (PID $(port_pid)); run stop first" >&2; exit 1; fi
  ( cd "$WEB" && nohup node "$VITE" preview --outDir "$OUT" --port "$SERVE_PORT" --strictPort --host 127.0.0.1 > "$LOG" 2>&1 & echo $! > "$PIDFILE.pid" )
  local rawpid; rawpid="$(cat "$PIDFILE.pid")"; rm -f "$PIDFILE.pid"
  local pid="$rawpid"; [ -r "/proc/$rawpid/winpid" ] && pid="$(cat "/proc/$rawpid/winpid")"
  echo "$pid" > "$PIDFILE"
  for _ in $(seq 1 60); do
    if answers; then
      local listener; listener="$(port_pid)"
      [ -n "$listener" ] && pid="$listener" && echo "$pid" > "$PIDFILE"
      echo "serving $URL (PID $pid, log $LOG)"; return 0
    fi
    sleep 1
  done
  echo "server did not answer on $URL within 60 s; log:" >&2; tail -n 20 "$LOG" >&2
  cmd_stop; exit 1
}

cmd_stop() {
  local stopped=0
  if [ -f "$PIDFILE" ]; then kill_proc "$(cat "$PIDFILE")" && stopped=1; rm -f "$PIDFILE"; fi
  local p; p="$(port_pid)"
  if [ -n "$p" ]; then kill_proc "$p" && stopped=1; fi
  sleep 1
  if [ -n "$(port_pid)" ]; then echo "port $SERVE_PORT still taken" >&2; exit 1; fi
  [ $stopped -eq 1 ] && echo "stopped" || echo "nothing to stop"
}

cmd_status() {
  echo "pid: $(cat "$PIDFILE" 2>/dev/null || echo none)  listening: $(port_pid || true)  url: $URL"
  [ -f "$STATE/build.json" ] && echo "build: $(cat "$STATE/build.json")"
  if answers; then echo "answers: yes"; else echo "answers: no"; exit 1; fi
}

case "${1:-}" in
  build) cmd_build ;;
  start) cmd_start ;;
  stop) cmd_stop ;;
  status) cmd_status ;;
  restart) cmd_stop; cmd_start ;;
  *) echo "usage: bash tools/ebook-pipeline/serve-branch.sh build|start|stop|status|restart" >&2; exit 2 ;;
esac
