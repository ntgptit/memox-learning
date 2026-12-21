"""Tests of .claude/hooks/defect-log-stop.py: the Stop hook that keeps a caught defect from ending a turn unrecorded."""
from __future__ import annotations

import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
import unittest.mock
from datetime import datetime, timedelta, timezone
from pathlib import Path

import yaml

from support import entry

REPO = Path(__file__).resolve().parents[3]
HOOK = REPO / '.claude/hooks/defect-log-stop.py'
spec = importlib.util.spec_from_file_location('defect_log_stop', HOOK)
hook = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hook)

HOUR = timedelta(hours=1)
NOW = datetime.now(timezone.utc)
NO_PROBLEMS = lambda root: []  # noqa: E731


def human(text: str, at: datetime, uuid: str = 'u1', kind: str = 'human') -> dict:
    return {'type': 'user', 'uuid': uuid, 'timestamp': at.isoformat().replace('+00:00', 'Z'), 'origin': {'kind': kind}, 'message': {'role': 'user', 'content': text}}


class Repo:
    """A throw-away git repository on branch main with docs/defects/."""

    def __init__(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        (self.root / 'docs' / 'defects').mkdir(parents=True)
        (self.root / 'README.md').write_text('x', encoding='utf-8')
        self.git('init', '-q', '-b', 'main')
        self.commit('chore: start', when=NOW - 5 * HOUR)

    def git(self, *args: str, when: datetime | None = None) -> str:
        env = {**os.environ, 'GIT_AUTHOR_NAME': 't', 'GIT_AUTHOR_EMAIL': 't@t', 'GIT_COMMITTER_NAME': 't', 'GIT_COMMITTER_EMAIL': 't@t'}
        if when is not None:
            env['GIT_AUTHOR_DATE'] = env['GIT_COMMITTER_DATE'] = when.isoformat()
        return subprocess.run(['git', *args], cwd=self.root, capture_output=True, text=True, env=env, check=True).stdout

    def commit(self, subject: str, when: datetime | None = None) -> None:
        self.git('add', '-A')
        self.git('commit', '-q', '--allow-empty', '-m', subject, when=when)

    def write_entry(self, found_by: str = 'user', mtime: datetime | None = None, name: str = 'sample-defect') -> Path:
        data = entry(id=f'2026-11-25-{name}', found_by=found_by, **({'reported': 'It flashes.', 'escape': 'No test.'} if found_by == 'user' else {}))
        path = self.root / 'docs' / 'defects' / f'{data["id"]}.yaml'
        path.write_text(yaml.safe_dump(data, allow_unicode=True, sort_keys=False), encoding='utf-8')
        if mtime is not None:
            os.utime(path, (mtime.timestamp(), mtime.timestamp()))
        return path

    def close(self) -> None:
        self.tmp.cleanup()


class TextTest(unittest.TestCase):
    def test_complaints_are_recognised(self) -> None:
        for text in ('Khi chuyển tab app đang bị nháy mạnh ở nút tiếp tục', 'Thẻ đang bị chắn ngang vì bottom nav, hãy fix', 'Sao sửa rồi mà hiệu suất lại giảm nhỉ',
                     'Không chụp kết quả sao tao confirm được. Có mỗi thế sao mày còn lười?', 'cần giải quyết root cause', 'nút này bị lệch', 'chữ bị tràn ra ngoài',
                     'the button flickers', 'this is a regression', 'Điều tra các màn về tràn chữ vỡ layout', 'sao lại không hiện?'):
            with self.subTest(text=text):
                self.assertIsNotNone(hook.signal_in(text), text)

    def test_requests_and_questions_are_not_complaints(self) -> None:
        for text in ('Thêm hook Stop ép ghi sổ lỗi', 'Tạo pr và merge', 'Làm tiếp trang bộ thẻ trước', 'Up ảnh compare sau fix', 'các phần lệch với main',
                     'Sao chép bộ thẻ sang bộ khác, không xóa bộ gốc', 'Sao lưu dữ liệu lại mỗi ngày', 'Nên xây dựng bộ harness để lưu các lỗi bắt được',
                     'Lúc load bộ thẻ có đang load cả deck tree không?'):
            with self.subTest(text=text):
                self.assertIsNone(hook.signal_in(text), text)

    def test_harness_blocks_and_pasted_material_are_not_the_users_words(self) -> None:
        text = '<system-reminder>Rules: sai, lệch, bị nháy, root cause</system-reminder>\nTạo pr và merge\n<pasted_content id="x">it is broken and bị lỗi</pasted_content>'
        self.assertEqual(hook.clean(text), 'Tạo pr và merge')
        self.assertIsNone(hook.signal_in(text))
        self.assertIsNone(hook.signal_in('[Image: original 100x100]\nTạo pr và merge'))

    def test_decomposed_unicode_still_matches(self) -> None:
        import unicodedata
        self.assertIsNotNone(hook.signal_in(unicodedata.normalize('NFD', 'nút bị nháy')))

    def test_waiver_needs_the_exact_line_and_a_reason(self) -> None:
        self.assertEqual(hook.waiver_in('Xong.\nSổ lỗi: không ghi — chỉ là câu hỏi về thiết kế, không có lỗi.\n'), 'chỉ là câu hỏi về thiết kế, không có lỗi.')
        self.assertEqual(hook.waiver_in('Sổ lỗi: không ghi - tin nhắn dán lại báo cáo cũ'), 'tin nhắn dán lại báo cáo cũ')
        self.assertIsNone(hook.waiver_in('Sổ lỗi: không ghi — ok'))
        self.assertIsNone(hook.waiver_in('Sổ lỗi: đã ghi'))
        self.assertIsNone(hook.waiver_in(''))


class TranscriptTest(unittest.TestCase):
    def test_only_the_users_own_messages_count(self) -> None:
        entries = [
            human('bị nháy', NOW, 'a'),
            {**human('<task-notification>x</task-notification>', NOW, 'b'), 'origin': {'kind': 'task-notification'}},
            {'type': 'user', 'uuid': 'c', 'timestamp': NOW.isoformat(), 'message': {'content': [{'type': 'tool_result', 'content': 'x'}]}},
            {'type': 'assistant', 'uuid': 'd', 'timestamp': NOW.isoformat(), 'message': {'content': [{'type': 'text', 'text': 'hi'}]}},
            {**human('from a subagent', NOW, 'e'), 'isSidechain': True},
            {**human([{'type': 'text', 'text': 'có ảnh'}], NOW, 'f'), 'message': {'content': [{'type': 'image'}, {'type': 'text', 'text': 'có ảnh'}]}},
            {**human('thông báo hệ thống: app bị nháy', NOW, 'g'), 'origin': {'kind': 'system'}},  # plain text, but not the user's
        ]
        self.assertEqual([m.key for m in hook.human_messages(entries)], ['a', 'f'])

    def test_a_transcript_without_origin_falls_back_to_plain_text_entries(self) -> None:
        plain = lambda text, uuid: {'type': 'user', 'uuid': uuid, 'timestamp': NOW.isoformat(), 'message': {'content': text}}  # noqa: E731
        entries = [plain('bị nháy', 'a'), plain('<task-notification>x</task-notification>', 'b'), {**plain('x', 'c'), 'isMeta': True}]
        self.assertEqual([m.key for m in hook.human_messages(entries)], ['a'])

    def test_last_assistant_text_is_the_final_message(self) -> None:
        entries = [
            {'type': 'assistant', 'message': {'content': [{'type': 'text', 'text': 'first'}]}},
            {'type': 'assistant', 'message': {'content': [{'type': 'tool_use', 'name': 'Bash'}]}},
            {'type': 'assistant', 'message': {'content': [{'type': 'text', 'text': 'last'}, {'type': 'thinking', 'thinking': 'x'}]}},
        ]
        self.assertEqual(hook.last_assistant_text(entries), 'last')

    def test_missing_or_broken_transcript_is_empty(self) -> None:
        self.assertEqual(hook.read_transcript('/nonexistent'), [])
        self.assertEqual(hook.read_transcript(None), [])
        with tempfile.NamedTemporaryFile('w', suffix='.jsonl', delete=False) as handle:
            handle.write('not json\n{"type": "user"}\n')
        self.assertEqual(len(hook.read_transcript(handle.name)), 1)
        os.unlink(handle.name)


class DecideTest(unittest.TestCase):
    def setUp(self) -> None:
        self.repo = Repo()
        self.addCleanup(self.repo.close)
        self.ask = hook.Message('m1', NOW - HOUR, 'Khi chuyển tab app đang bị nháy mạnh ở nút tiếp tục')

    def decide(self, message=None, text: str = 'Đã sửa.', validate=NO_PROBLEMS):
        return hook.decide(self.repo.root, message or self.ask, text, validate)

    def test_a_repo_without_a_defect_log_is_left_alone(self) -> None:
        (self.repo.root / 'docs' / 'defects').rmdir()
        self.assertIsNone(self.decide())
        self.assertIsNone(hook.decide(self.repo.root, None, ''))

    def test_a_message_that_is_not_a_complaint_passes(self) -> None:
        self.assertIsNone(self.decide(hook.Message('m', NOW - HOUR, 'Tạo pr và merge')))

    def test_a_user_complaint_with_nothing_recorded_blocks_and_says_what_to_do(self) -> None:
        reason = self.decide()
        self.assertIn('found_by: user', reason)
        self.assertIn('nháy', reason)
        self.assertIn('defect_log new', reason)
        self.assertIn('Sổ lỗi: không ghi — ', reason)  # the way out is always offered

    def test_an_entry_from_the_user_written_since_the_message_passes(self) -> None:
        self.repo.write_entry('user')
        self.assertIsNone(self.decide())

    def test_an_entry_by_someone_else_does_not_satisfy_a_user_report(self) -> None:
        self.repo.write_entry('agent')
        self.assertIn('found_by: user', self.decide())

    def test_an_entry_older_than_the_message_does_not_count(self) -> None:
        self.repo.write_entry('user', mtime=NOW - 3 * HOUR)
        self.assertIn('found_by: user', self.decide())

    def test_an_entry_merged_since_the_message_counts_even_when_the_file_is_old(self) -> None:
        path = self.repo.write_entry('user')
        self.repo.commit('docs: defect', when=NOW - HOUR // 2)
        os.utime(path, (NOW.timestamp() - 3 * 3600,) * 2)
        self.assertIsNone(self.decide())

    def test_the_waiver_line_lets_a_wrong_guess_stop(self) -> None:
        self.assertIsNone(self.decide(text='Xong.\nSổ lỗi: không ghi — đây là câu hỏi về thiết kế, không có lỗi nào.'))
        self.assertIn('found_by: user', self.decide(text='Sổ lỗi: không ghi — ok'))

    def test_a_fix_commit_this_turn_without_an_entry_blocks(self) -> None:
        self.repo.git('checkout', '-q', '-b', 'work')
        self.repo.commit('fix(decks): draw the button once sessions are read', when=NOW - HOUR // 2)
        reason = self.decide(hook.Message('m', NOW - HOUR, 'Làm tiếp trang bộ thẻ trước'))
        self.assertIn('commit sửa lỗi', reason)
        self.assertIn('fix(decks)', reason)

    def test_a_fix_commit_with_an_entry_passes_and_an_old_fix_is_ignored(self) -> None:
        self.repo.git('checkout', '-q', '-b', 'work')
        self.repo.commit('fix(decks): old', when=NOW - 3 * HOUR)
        message = hook.Message('m', NOW - HOUR, 'Làm tiếp trang bộ thẻ trước')
        self.assertIsNone(self.decide(message))  # made before this turn
        self.repo.commit('fix(decks): new', when=NOW - HOUR // 2)
        self.assertIn('commit sửa lỗi', self.decide(message))
        self.repo.write_entry('agent')
        self.assertIsNone(self.decide(message))

    def test_a_fix_commit_can_be_waived_like_a_complaint(self) -> None:
        self.repo.git('checkout', '-q', '-b', 'work')
        self.repo.commit('fix(decks): typo in a comment', when=NOW - HOUR // 2)
        message = hook.Message('m', NOW - HOUR, 'Làm tiếp trang bộ thẻ trước')
        self.assertIn('commit sửa lỗi', self.decide(message))
        self.assertIsNone(self.decide(message, text='Xong.\nSổ lỗi: không ghi — chỉ sửa chính tả trong chú thích, không phải lỗi.'))

    def test_an_entry_committed_before_the_message_does_not_count_even_in_git_history(self) -> None:
        path = self.repo.write_entry('user')
        self.repo.commit('docs: an older defect', when=NOW - 3 * HOUR)
        os.utime(path, (NOW.timestamp() - 3 * 3600,) * 2)
        self.assertIn('found_by: user', self.decide())

    def test_a_commit_that_is_not_a_fix_does_not_trigger(self) -> None:
        self.repo.git('checkout', '-q', '-b', 'work')
        self.repo.commit('feat(decks): something new', when=NOW - HOUR // 2)
        self.assertIsNone(self.decide(hook.Message('m', NOW - HOUR, 'Làm tiếp trang bộ thẻ trước')))

    def test_an_entry_written_this_turn_must_pass_the_check(self) -> None:
        self.repo.write_entry('user')
        reason = self.decide(validate=lambda root: ['2026-11-25-sample-defect.yaml: "symptom" still has a TODO'])
        self.assertIn('defect_log check', reason)
        self.assertIn('still has a TODO', reason)

    def test_the_check_is_not_run_when_nothing_was_written(self) -> None:
        calls = []
        self.decide(hook.Message('m', NOW - HOUR, 'Tạo pr và merge'), validate=lambda root: calls.append(root) or ['x'])
        self.assertEqual(calls, [])


class RealToolTest(unittest.TestCase):
    """The hook with the real `defect_log check --generated`: a scaffold with TODOs blocks, a complete entry with a fresh catalogue passes."""

    def test_scaffold_blocks_until_filled_in_and_generated(self) -> None:
        repo = Repo()
        self.addCleanup(repo.close)
        env = {**os.environ, 'PYTHONPATH': str(REPO / 'tools/defect-log')}
        run = lambda *args: subprocess.run([sys.executable, '-m', 'defect_log', '--root', str(repo.root), *args], capture_output=True, text=True, env=env)  # noqa: E731
        run('new', 'flash', '--found-by', 'user', '--area', 'decks')
        self.assertTrue(any('TODO' in line for line in hook.tool_check(repo.root)))
        for path in (repo.root / 'docs' / 'defects').glob('*.yaml'):
            path.unlink()
        repo.write_entry('user')
        self.assertTrue(any('out of date' in line for line in hook.tool_check(repo.root)))  # the catalogue was not generated
        self.assertEqual(run('generate').returncode, 0)
        self.assertEqual(hook.tool_check(repo.root), [])


class CounterTest(unittest.TestCase):
    """The reminder count lives in the OS temp folder (not '/tmp', which on Windows is <current drive>:\tmp and may not exist)."""

    def test_default_folder_is_the_os_temp_folder(self) -> None:
        env = {key: value for key, value in os.environ.items() if key != hook.STATE_DIR_ENV}
        with unittest.mock.patch.dict(os.environ, env, clear=True):
            self.assertEqual(hook.state_path('a/b c').parent, Path(tempfile.gettempdir()))
        self.assertEqual(hook.state_path('a/b c').name, 'defect-log-stop-a_b_c.json')

    def test_counts_per_message_in_the_state_folder(self) -> None:
        with tempfile.TemporaryDirectory() as folder, unittest.mock.patch.dict(os.environ, {hook.STATE_DIR_ENV: folder}):
            self.assertEqual([hook.bump('s', 'm1'), hook.bump('s', 'm1'), hook.bump('s', 'm2')], [1, 2, 1])
            self.assertEqual(json.loads((Path(folder) / 'defect-log-stop-s.json').read_text(encoding='utf-8')), {'m1': 2, 'm2': 1})


class MainTest(unittest.TestCase):
    """The script as Claude Code runs it: JSON on stdin, a JSON decision on stdout, at most MAX_BLOCKS reminders per message."""

    def setUp(self) -> None:
        self.repo = Repo()
        self.addCleanup(self.repo.close)
        self.session = f'test-{os.getpid()}-{time.time_ns()}'
        state = tempfile.TemporaryDirectory()
        self.addCleanup(state.cleanup)
        self.state_dir = Path(state.name)
        self.transcript = self.repo.root / 'transcript.jsonl'
        lines = [human('Khi chuyển tab app đang bị nháy mạnh ở nút tiếp tục', NOW - HOUR, 'ask'),
                 {'type': 'assistant', 'uuid': 'a', 'timestamp': NOW.isoformat(), 'message': {'content': [{'type': 'text', 'text': 'Đã sửa.'}]}}]
        self.transcript.write_text('\n'.join(json.dumps(line) for line in lines), encoding='utf-8')

    def run_hook(self, stdin: str | None = None, **extra) -> subprocess.CompletedProcess:
        payload = stdin if stdin is not None else json.dumps({'session_id': self.session, 'cwd': str(self.repo.root), 'transcript_path': str(self.transcript), **extra})
        # cp1252 is what a Windows console gives the hook: a Vietnamese reason must still come out as JSON, not a crash that lets the turn end.
        env = {**os.environ, 'PYTHONIOENCODING': 'cp1252', hook.STATE_DIR_ENV: str(self.state_dir)}
        return subprocess.run([sys.executable, str(HOOK)], input=payload, capture_output=True, text=True, encoding='utf-8', env=env)

    def test_blocks_twice_then_lets_the_session_stop(self) -> None:
        for _ in range(hook.MAX_BLOCKS):
            result = self.run_hook()
            self.assertEqual(result.returncode, 0)
            decision = json.loads(result.stdout)
            self.assertEqual(decision['decision'], 'block')
            self.assertIn('found_by: user', decision['reason'])
        last = self.run_hook()
        self.assertEqual((last.returncode, last.stdout.strip()), (0, ''))
        self.assertIn('letting the session stop', last.stderr)

    def test_passes_once_the_entry_is_written_and_the_catalogue_generated(self) -> None:
        self.repo.write_entry('user')
        # The entry alone is not enough: the catalogue must be current (`check --generated`).
        stale = json.loads(self.run_hook().stdout)
        self.assertIn('out of date', stale['reason'])
        env = {**os.environ, 'PYTHONPATH': str(REPO / 'tools/defect-log')}
        subprocess.run([sys.executable, '-m', 'defect_log', '--root', str(self.repo.root), 'generate'], env=env, check=True, capture_output=True)
        result = self.run_hook()
        self.assertEqual((result.returncode, result.stdout.strip()), (0, ''))

    def test_the_waiver_in_the_last_message_passes(self) -> None:
        result = self.run_hook(last_assistant_message='Xong.\nSổ lỗi: không ghi — đây là một câu hỏi, không có lỗi nào cả.')
        self.assertEqual((result.returncode, result.stdout.strip()), (0, ''))

    def test_a_bug_in_the_hook_never_traps_the_session(self) -> None:
        for stdin in ('not json', '{"cwd": "/nonexistent-dir", "transcript_path": 5}', ''):
            with self.subTest(stdin=stdin):
                result = self.run_hook(stdin=stdin)
                self.assertEqual((result.returncode, result.stdout.strip()), (0, ''))


if __name__ == '__main__':
    unittest.main()
