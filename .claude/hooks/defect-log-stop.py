#!/usr/bin/env python3
"""Stop hook: do not let a turn end while a defect that was caught in it has not been written to the defect log (docs/defects/,
.claude/skills/defect-log/SKILL.md). Added with the owner's request on 2026-11-25 to enforce the "Sổ lỗi" rule in CLAUDE.md.

It blocks, with a reason that says what to do, when for the turn that is ending:
  1. the user's latest message reads like a defect report (a complaint pattern, see SIGNALS) and no entry with `found_by: user` was
     written or merged since that message; or
  2. a `fix…` commit was made since that message and no entry at all was written or merged since; or
  3. an entry written since that message does not pass `defect_log check --generated` (a TODO left by `new`, a stale catalogue).
A turn that is not a defect (the pattern guessed wrong) stops by putting one line in its final message: `Sổ lỗi: không ghi — <reason>`.
At most MAX_BLOCKS reminders per user message, so it can never trap a session; any error inside the hook lets the session stop.
Only the user's own messages count: tool results, task notifications and <system-reminder> blocks are removed before matching."""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import tempfile
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable, NamedTuple

MAX_BLOCKS = 2
STATE_DIR_ENV = 'DEFECT_LOG_STOP_STATE_DIR'
DEFECTS_DIR = 'docs/defects'

# Text that is not the user's words: harness blocks inside a user message, and pasted material.
STRIPPED = re.compile(
    r'<(system-reminder|local-command-caveat|local-command-stdout|local-command-stderr|command-name|command-message|command-args|'
    r'task-notification|pasted_content)\b[^>]*>.*?</\1>',
    re.DOTALL,
)
IMAGE_NOTE = re.compile(r'^\[Image[^\]]*\]\s*$', re.MULTILINE)

# What a complaint looks like, in Vietnamese and English. Deliberately about symptoms ("nháy", "lệch", "bị chắn") and not about the bare
# word "lỗi", which appears in plain requests such as "ghi sổ lỗi". A wrong guess costs one line (the waiver), a miss costs a lesson.
SIGNALS = [
    r'nháy', r'giật', r'\blag\b', r'\bđơ\b', r'\btreo\b', r'dính viền', r'bị chắn', r'chắn ngang', r'che mất',
    # "lệch" and "tràn" alone are neutral ("các phần lệch với main"): only as a complaint.
    r'(?:bị|đang|hơi|còn|vẫn|căn)\s+lệch', r'lệch\s+(?:rồi|quá)', r'(?:bị|đang)\s+tràn', r'tràn\s+(?:chữ|ra|viền)', r'bị vỡ', r'vỡ\s+(?:layout|giao diện|bố cục)',
    r'\bsai\b', r'chưa đúng', r'không đúng', r'\bhỏng\b', r'\bcrash\b', r'\bbug\b', r'\blười\b',
    r'mất (?:chữ|nút|dữ liệu)',
    r'không (?:hiển thị|chạy|hoạt động|lưu|mở được|bấm được|thấy|load|tải)',
    # A reproach about the work not being checked ("Không chụp kết quả sao tao confirm được").
    r'(?:chưa|không) (?:chụp|kiểm|đo|xác nhận|test|verify)',
    r'bị (?:lỗi|sai|lệch|chậm|giật|nháy|treo|đơ|mất|vỡ|che|chắn)',
    # "sao ... lại/mà/được": a question that is a complaint. Not "sao chép" / "sao lưu" (copy / back up), which are requests.
    r'\bsao\b(?!\s+(?:chép|lưu|y\b))[^.\n]{0,60}\b(?:lại|mà|được)\b',
    r'hiệu suất[^.\n]{0,30}(?:giảm|kém|chậm)',
    r'root cause',
    r'\b(?:flicker\w*|flash(?:es|ing)?|broken|glitch\w*|overflow\w*|misaligned|regress\w*)\b',
]
SIGNAL_PATTERN = re.compile('|'.join(f'(?:{pattern})' for pattern in SIGNALS), re.IGNORECASE)

WAIVER = re.compile(r'^\s*Sổ lỗi:\s*không ghi\s*[—–-]\s*(\S.{9,})$', re.IGNORECASE | re.MULTILINE)
FIX_SUBJECT = re.compile(r'^(?:fix|hotfix)(?:\([^)]*\))?!?:', re.IGNORECASE)
FOUND_BY = re.compile(r'^found_by:\s*([a-z_]+)', re.MULTILINE)


class Message(NamedTuple):
    key: str
    at: datetime
    text: str


def clean(text: str) -> str:
    """The user's own words: harness blocks, pasted material and image notes removed, composed (NFC) so word boundaries work."""
    return unicodedata.normalize('NFC', IMAGE_NOTE.sub('', STRIPPED.sub('', text))).strip()


def signal_in(text: str) -> str | None:
    match = SIGNAL_PATTERN.search(clean(text))
    return match.group(0) if match else None


def waiver_in(text: str) -> str | None:
    match = WAIVER.search(text or '')
    return match.group(1).strip() if match else None


def parse_time(value: str) -> datetime | None:
    try:
        return datetime.fromisoformat(value.replace('Z', '+00:00'))
    except (ValueError, AttributeError):
        return None


def read_transcript(path: str | None) -> list[dict]:
    if not path or not Path(path).is_file():
        return []
    entries = []
    for line in Path(path).read_text(encoding='utf-8', errors='replace').splitlines():
        try:
            entries.append(json.loads(line))
        except json.JSONDecodeError:
            continue
    return entries


def _text_of(content: object) -> str | None:
    """The text of a message body; None when it is a tool result (not the user's words)."""
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        if any(isinstance(item, dict) and item.get('type') == 'tool_result' for item in content):
            return None
        return '\n'.join(item.get('text', '') for item in content if isinstance(item, dict) and item.get('type') == 'text')
    return None


def human_messages(entries: list[dict]) -> list[Message]:
    """The user's own messages, oldest first. A message is the user's when it says so (`origin.kind == "human"`); transcripts that do not
    carry `origin` at all fall back to "a user entry with text that is not a harness block"."""
    has_origin = any(isinstance(entry.get('origin'), dict) for entry in entries if entry.get('type') == 'user')
    found = []
    for entry in entries:
        if entry.get('type') != 'user' or entry.get('isSidechain'):
            continue
        origin = entry.get('origin')
        if has_origin and not (isinstance(origin, dict) and origin.get('kind') == 'human'):
            continue
        text = _text_of((entry.get('message') or {}).get('content'))
        if text is None:
            continue
        if not has_origin and (text.lstrip().startswith('<') or entry.get('isMeta')):
            continue
        at = parse_time(entry.get('timestamp', ''))
        if at is not None and clean(text):
            found.append(Message(str(entry.get('uuid') or entry.get('timestamp')), at, text))
    return found


def last_assistant_text(entries: list[dict]) -> str:
    for entry in reversed(entries):
        if entry.get('type') != 'assistant' or entry.get('isSidechain'):
            continue
        content = (entry.get('message') or {}).get('content')
        if isinstance(content, list):
            text = '\n'.join(item.get('text', '') for item in content if isinstance(item, dict) and item.get('type') == 'text')
            if text.strip():
                return text
    return ''


def git(root: Path, *args: str) -> str:
    return subprocess.run(['git', *args], cwd=root, capture_output=True, text=True, encoding='utf-8', errors='replace', check=False).stdout


def base_ref(root: Path) -> str | None:
    return next((ref for ref in ('origin/main', 'main') if git(root, 'rev-parse', '--verify', '-q', ref).strip()), None)


def fix_commits_since(root: Path, since: datetime) -> list[str]:
    base = base_ref(root)
    if base is None:
        return []
    subjects = git(root, 'log', f'--since={since.isoformat()}', '--format=%s', f'{base}..HEAD').splitlines()
    return [subject for subject in subjects if FIX_SUBJECT.match(subject)]


def entries_since(root: Path, since: datetime) -> dict[str, str]:
    """Defect files written (mtime) or committed/merged on HEAD or main since `since`: file name -> its `found_by`."""
    names: set[str] = set()
    directory = root / DEFECTS_DIR
    if directory.is_dir():
        names |= {path.name for path in directory.glob('*.yaml') if not path.name.startswith('_') and path.stat().st_mtime >= since.timestamp() - 1}
    refs = [ref for ref in ('HEAD', base_ref(root)) if ref]
    listed = git(root, 'log', f'--since={since.isoformat()}', '--name-only', '--pretty=format:', *refs, '--', DEFECTS_DIR)
    names |= {Path(line).name for line in listed.splitlines() if line.endswith('.yaml') and not Path(line).name.startswith('_')}
    result = {}
    for name in sorted(names):
        path = directory / name
        if path.is_file():
            match = FOUND_BY.search(path.read_text(encoding='utf-8', errors='replace'))
            result[name] = match.group(1) if match else ''
    return result


def tool_check(root: Path) -> list[str]:
    """Problems `defect_log check --generated` finds in the log (empty when it passes or the tool is missing)."""
    tool = Path(__file__).resolve().parents[2] / 'tools' / 'defect-log'
    if not (tool / 'defect_log').is_dir() or not (root / DEFECTS_DIR).is_dir():
        return []
    run = subprocess.run([sys.executable, '-m', 'defect_log', '--root', str(root), 'check', '--generated'], cwd=root, capture_output=True, text=True, encoding='utf-8', errors='replace',
                         env={**os.environ, 'PYTHONPATH': str(tool)}, check=False)
    return [line for line in run.stdout.splitlines() if line.strip()] if run.returncode != 0 else []


HOWTO = (
    'Ghi bằng skill defect-log: `export PYTHONPATH=tools/defect-log && python3 -m defect_log new <slug> --found-by {found_by} --kind technical --area <khu vực>`, '
    'điền hết (không còn TODO), rồi `python3 -m defect_log check --generated` và `python3 -m defect_log generate`; commit YAML cùng docs/_generated/defect-catalogue.md.'
)
WAIVER_HINT = 'Nếu hook đoán nhầm (đây không phải lỗi), thêm đúng một dòng vào tin nhắn cuối: `Sổ lỗi: không ghi — <lý do cụ thể>`.'


def decide(root: Path, message: Message | None, assistant_text: str, validate: Callable[[Path], list[str]] = tool_check) -> str | None:
    """The reason to block this stop, or None to let it stop."""
    if message is None or not (root / DEFECTS_DIR).is_dir():
        return None
    reasons: list[str] = []
    written = entries_since(root, message.at)
    waived = waiver_in(assistant_text) is not None

    said = signal_in(message.text)
    if said is not None and 'user' not in written.values() and not waived:
        quote = ' '.join(clean(message.text).split())[:160]
        reasons.append(
            f'Người dùng vừa báo có gì đó sai ("{said}" trong: "{quote}") nhưng chưa có mục `found_by: user` nào trong docs/defects/ được ghi từ tin nhắn đó. '
            'Lỗi người dùng báo luôn được ghi, kèm nguyên văn lời họ (`reported`) và vì sao mọi kiểm tra của ta bỏ lọt (`escape`), kể cả khi điều tra ra không phải lỗi (`status: NOT_A_BUG`). '
            + HOWTO.format(found_by='user')
        )
    fixes = fix_commits_since(root, message.at)
    if fixes and not written and not waived:
        reasons.append(
            f'Lượt này có commit sửa lỗi ({"; ".join(fixes[:3])}) nhưng không có mục nào trong docs/defects/ được ghi hay merge. Mỗi lỗi bắt được phải vào sổ trong cùng thay đổi với bản sửa. '
            + HOWTO.format(found_by='agent|test|gate|review')
        )
    if written:
        problems = validate(root)
        if problems:
            reasons.append('Sổ lỗi chưa qua `defect_log check --generated`:\n' + '\n'.join(f'  - {line}' for line in problems[:8]))
    if not reasons:
        return None
    return 'Sổ lỗi (CLAUDE.md mục "Sổ lỗi", skill defect-log) chưa xong, chưa được dừng:\n- ' + '\n- '.join(reasons) + '\n' + WAIVER_HINT


def state_path(session_id: str) -> Path:
    """The per-session count file, in the OS temp folder: Path('/tmp') is <current drive>:\\tmp on Windows and may not exist
    (docs/defects/2026-12-05-defect-log-stop-counter-in-missing-tmp.yaml). STATE_DIR_ENV overrides the folder (tests)."""
    folder = os.environ.get(STATE_DIR_ENV) or tempfile.gettempdir()
    return Path(folder) / f'defect-log-stop-{re.sub(r"[^A-Za-z0-9_-]", "_", session_id)}.json'


def bump(session_id: str, key: str) -> int:
    """How many times this user message has been reminded, counting this one (kept per session in the OS temp folder)."""
    path = state_path(session_id)
    try:
        counts = json.loads(path.read_text(encoding='utf-8'))
    except (OSError, ValueError):
        counts = {}
    counts[key] = counts.get(key, 0) + 1
    try:
        path.write_text(json.dumps(counts), encoding='utf-8')
    except OSError:
        pass
    return counts[key]


def main() -> int:
    try:
        payload = json.loads(sys.stdin.buffer.read().decode('utf-8', 'replace') or '{}')
        root = Path(git(Path(payload.get('cwd') or '.'), 'rev-parse', '--show-toplevel').strip() or '.')
        entries = read_transcript(payload.get('transcript_path'))
        messages = human_messages(entries)
        message = messages[-1] if messages else None
        assistant_text = payload.get('last_assistant_message') or last_assistant_text(entries)
        reason = decide(root, message, assistant_text)
        if reason is None or message is None:
            return 0
        if bump(str(payload.get('session_id', 'x')), message.key) > MAX_BLOCKS:
            print(f'defect log: still not recorded after {MAX_BLOCKS} reminders, letting the session stop', file=sys.stderr)
            return 0
        print(json.dumps({'decision': 'block', 'reason': reason}))
        return 0
    except Exception as error:  # a bug in this hook must never trap the session
        print(f'defect log hook error (ignored): {error!r}', file=sys.stderr)
        return 0


if __name__ == '__main__':
    raise SystemExit(main())
