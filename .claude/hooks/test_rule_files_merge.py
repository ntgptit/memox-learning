"""Tests of rule-files-merge.py: run with `python3 -m unittest discover -s .claude/hooks -p 'test_*.py'`."""
import importlib.util
import json
import pathlib
import subprocess
import sys
import unittest

HOOK = pathlib.Path(__file__).with_name("rule-files-merge.py")
spec = importlib.util.spec_from_file_location("rule_files_merge", HOOK)
hook = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hook)

REPO = "ntgptit/memox-learning"
RULE_FILE = "packages/ebook-templates/series-conformance.json"
BOOK_FILE = "packages/ebook-templates/src/volumes/korean-general/book-7/manifest.ts"


def bash(command):
    return {"tool_name": "Bash", "tool_input": {"command": command}, "cwd": "/repo"}


def target_of(command, branch="claude/some-branch"):
    return hook.merge_target(bash(command), lambda: branch)


class MergeTargetTest(unittest.TestCase):
    def test_a_pull_request_merged_through_the_api_is_a_merge(self):
        expected = {"kind": "pr", "repo": REPO, "number": 76}
        self.assertEqual(target_of(f"gh api -X PUT repos/{REPO}/pulls/76/merge -f merge_method=merge"), expected)
        self.assertEqual(target_of(f"gh api --method put repos/{REPO}/pulls/76/merge"), expected)
        self.assertEqual(target_of(f"gh api -X PUT repos/{REPO}/pulls/76/ccr/auto_merge -f merge_method=squash"), expected)
        self.assertEqual(target_of(f"cd /repo && git fetch origin && gh api -X PUT repos/{REPO}/pulls/76/merge"), expected)

    def test_reading_a_pull_request_is_not_a_merge(self):
        self.assertIsNone(target_of(f"gh api repos/{REPO}/pulls/76/merge"))
        self.assertIsNone(target_of(f"gh api repos/{REPO}/pulls/76 --jq .mergeable_state"))
        self.assertIsNone(target_of(f"gh api repos/{REPO}/pulls/76/files?per_page=100"))
        self.assertIsNone(target_of(f"gh api -X PATCH repos/{REPO}/pulls/76 -f body=text"))

    def test_gh_pr_merge_is_a_merge_with_or_without_a_number(self):
        self.assertEqual(target_of("gh pr merge 76 --merge"), {"kind": "pr", "repo": None, "number": 76})
        self.assertEqual(target_of("gh pr merge --squash"), {"kind": "pr", "repo": None, "number": None})

    def test_a_push_to_main_is_a_merge_whatever_the_refspec(self):
        self.assertEqual(target_of("git push origin main"), {"kind": "push", "source": "main"})
        self.assertEqual(target_of("git push -u origin HEAD:main"), {"kind": "push", "source": "HEAD"})
        self.assertEqual(target_of("git push origin feat/book-7:refs/heads/main"), {"kind": "push", "source": "feat/book-7"})
        self.assertEqual(target_of("git push origin +HEAD:main"), {"kind": "push", "source": "HEAD"})
        self.assertEqual(target_of("git -C /repo push origin main"), {"kind": "push", "source": "main"})
        self.assertEqual(target_of("git merge --no-ff feat/x && git push origin main"), {"kind": "push", "source": "main"})
        self.assertEqual(target_of("git push origin :main"), {"kind": "push", "source": ""})
        self.assertEqual(target_of("git push --all origin"), {"kind": "push", "source": "main"})

    def test_a_bare_push_is_a_merge_only_on_main(self):
        self.assertEqual(target_of("git push", branch="main"), {"kind": "push", "source": "HEAD"})
        self.assertEqual(target_of("git push origin", branch="main"), {"kind": "push", "source": "HEAD"})
        self.assertIsNone(target_of("git push", branch="claude/some-branch"))

    def test_a_push_to_another_branch_is_not_a_merge(self):
        self.assertIsNone(target_of("git push -u origin claude/some-branch"))
        self.assertIsNone(target_of("git push origin main-backup"))
        self.assertIsNone(target_of("git push main feat/x"))
        self.assertIsNone(target_of("git commit -m 'docs: how to push to main'"))
        self.assertIsNone(target_of("git log origin/main --oneline"))
        self.assertIsNone(target_of("pnpm gate"))

    def test_the_github_merge_tool_is_a_merge(self):
        payload = {"tool_name": "mcp__github__merge_pull_request", "tool_input": {"owner": "ntgptit", "repo": "memox-learning", "pullNumber": 76}}
        self.assertEqual(hook.merge_target(payload, lambda: "x"), {"kind": "pr", "repo": REPO, "number": 76})

    def test_other_tools_are_not_merges(self):
        self.assertIsNone(hook.merge_target({"tool_name": "Edit", "tool_input": {"file_path": RULE_FILE}}, lambda: "main"))
        self.assertIsNone(hook.merge_target({"tool_name": "Bash", "tool_input": {}}, lambda: "main"))


class ProtectedTest(unittest.TestCase):
    def test_the_rule_files_are_protected(self):
        files = [
            RULE_FILE,
            "packages/ebook-templates/tests/series-conformance-cli.ts",
            "packages/ebook-templates/tests/series-conformance-rules.ts",
            "packages/ebook-templates/tests/architecture-guard.test.ts",
            "packages/ebook-templates/tests/architecture-guard-scan.ts",
            "packages/ebook-templates/tests/architecture-guard-checks.ts",
            "scripts/check-structure.mjs",
            ".claude/hooks/rule-files-merge.py",
            ".claude/settings.json",
        ]
        self.assertEqual(hook.protected(files), sorted(files))

    def test_the_code_and_the_other_tests_of_a_book_are_not(self):
        files = [
            BOOK_FILE,
            "packages/ebook-templates/tests/schema.test.ts",
            "packages/ebook-templates/tests/layout/layout-check.mjs",
            "scripts/check-structure.test.mjs",
            "scripts/check-ui.mjs",
            ".claude/hooks/defect-log-stop.py",
            "docs/architecture/decisions/0014-ebook-series-conformance.md",
        ]
        self.assertEqual(hook.protected(files), [])


class DecideTest(unittest.TestCase):
    MERGE = bash(f"gh api -X PUT repos/{REPO}/pulls/76/merge")

    def decide(self, payload, files):
        return hook.decide(payload, list_files=lambda target, cwd: files, current_branch=lambda: "x")

    def test_a_merge_that_changes_a_rule_file_asks_the_owner_and_names_the_file(self):
        decision = self.decide(self.MERGE, [BOOK_FILE, RULE_FILE])
        self.assertEqual(decision[0], "ask")
        self.assertIn(RULE_FILE, decision[1])
        self.assertNotIn(BOOK_FILE, decision[1])

    def test_a_merge_that_changes_no_rule_file_passes_untouched(self):
        self.assertIsNone(self.decide(self.MERGE, [BOOK_FILE]))
        self.assertIsNone(self.decide(self.MERGE, []))

    def test_a_merge_whose_files_cannot_be_read_asks(self):
        decision = self.decide(self.MERGE, None)
        self.assertEqual(decision[0], "ask")

    def test_a_command_that_merges_nothing_passes_without_reading_any_file(self):
        def never(target, cwd):
            raise AssertionError("listed the files of a command that merges nothing")

        self.assertIsNone(hook.decide(bash("pnpm gate"), list_files=never, current_branch=lambda: "x"))


class RunTest(unittest.TestCase):
    def run_hook(self, stdin):
        return subprocess.run([sys.executable, str(HOOK)], input=stdin, capture_output=True, text=True, timeout=30)

    def test_an_ordinary_command_prints_nothing(self):
        result = self.run_hook(json.dumps(bash("ls -la")))
        self.assertEqual((result.returncode, result.stdout), (0, ""))

    def test_unreadable_input_never_blocks_the_session(self):
        result = self.run_hook("not json")
        self.assertEqual((result.returncode, result.stdout), (0, ""))

    def test_a_push_that_deletes_main_prints_an_ask(self):
        result = self.run_hook(json.dumps(bash("git push origin :main")))
        output = json.loads(result.stdout)["hookSpecificOutput"]
        self.assertEqual((output["hookEventName"], output["permissionDecision"]), ("PreToolUse", "ask"))


class RegistrationTest(unittest.TestCase):
    def test_the_hook_is_registered_for_bash_and_the_merge_tool(self):
        settings = json.loads(HOOK.parents[1].joinpath("settings.json").read_text(encoding="utf-8"))
        matchers = [entry["matcher"] for entry in settings["hooks"]["PreToolUse"] if any(HOOK.name in h.get("command", "") for h in entry["hooks"])]
        self.assertEqual(matchers, ["Bash|mcp__github__merge_pull_request"])


if __name__ == "__main__":
    unittest.main()
