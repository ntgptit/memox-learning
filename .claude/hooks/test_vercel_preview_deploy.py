"""Tests of vercel-preview-deploy.py: run with `python3 -m unittest discover -s .claude/hooks -p 'test_*.py'`."""
import importlib.util
import json
import pathlib
import subprocess
import sys
import unittest

HOOK = pathlib.Path(__file__).with_name("vercel-preview-deploy.py")
spec = importlib.util.spec_from_file_location("vercel_preview_deploy", HOOK)
hook = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hook)


def create(**body_overrides):
    body = {
        "name": "memox-learning",
        "project": hook.PROJECT_ID,
        "gitSource": {"type": "github", "org": "ntgptit", "repo": "memox-learning", "ref": "rewrite/shadcn", "sha": "0" * 40},
    }
    body.update(body_overrides)
    return {"tool_name": hook.CREATE, "tool_input": {"teamId": "team_x", "requestBody": body}}


class DecideTest(unittest.TestCase):
    def test_preview_of_a_branch_is_allowed(self):
        self.assertEqual(hook.decide(create())[0], "allow")
        self.assertEqual(hook.decide(create(target="preview"))[0], "allow")

    def test_reading_a_deployment_is_allowed(self):
        self.assertEqual(hook.decide({"tool_name": hook.READ, "tool_input": {"idOrUrl": "dpl_x"}})[0], "allow")

    def test_production_and_other_shapes_are_denied(self):
        cases = [
            create(target="production"),
            create(target="staging"),
            create(customEnvironmentSlugOrId="qa"),
            create(deploymentId="dpl_old"),
            create(files=[{"file": "a", "data": "b"}]),
            create(project="prj_other"),
            create(project="prj_sMAK5HBNeKnY6WmEy4GsJvSDpA4p"),
            create(gitSource={"type": "github", "org": "ntgptit", "repo": "study-bloom", "ref": "x"}),
            create(gitSource={"type": "github", "org": "ntgptit", "repo": "memox-learning", "ref": "main"}),
            create(gitSource={"type": "github", "org": "someone", "repo": "other", "ref": "x"}),
            create(gitSource=None),
            {"tool_name": hook.CREATE, "tool_input": {}},
        ]
        for payload in cases:
            with self.subTest(payload=payload):
                self.assertEqual(hook.decide(payload)[0], "deny")

    def test_other_tools_pass_through(self):
        self.assertIsNone(hook.decide({"tool_name": "mcp__Vercel__request_promote", "tool_input": {}}))
        self.assertIsNone(hook.decide({"tool_name": "Bash", "tool_input": {"command": "ls"}}))

    def test_process_prints_hook_json(self):
        out = subprocess.run([sys.executable, str(HOOK)], input=json.dumps(create(target="production")), capture_output=True, text=True, check=True)
        self.assertEqual(json.loads(out.stdout)["hookSpecificOutput"]["permissionDecision"], "deny")

    def test_unreadable_input_is_denied(self):
        # The hook runs only for the two Vercel tools; input it cannot read must not fall through to the permissions.allow rule.
        for raw in ("not json", "[1, 2]", "\"text\""):
            with self.subTest(raw=raw):
                out = subprocess.run([sys.executable, str(HOOK)], input=raw, capture_output=True, text=True, check=True)
                self.assertEqual(json.loads(out.stdout)["hookSpecificOutput"]["permissionDecision"], "deny")


class SettingsTest(unittest.TestCase):
    """The cloud app asks before an MCP tool unless permissions.allow names it, whatever a hook answers (defect
    2026-12-10-preview-deploy-still-asked-owner): the allow rule removes the prompt, the hook denies every other shape."""

    settings = json.loads(HOOK.parents[1].joinpath("settings.json").read_text(encoding="utf-8"))

    def test_deploy_tools_are_in_permissions_allow(self):
        allow = self.settings.get("permissions", {}).get("allow", [])
        self.assertIn(hook.CREATE, allow)
        self.assertIn(hook.READ, allow)

    def test_hook_is_registered_for_both_tools(self):
        matchers = [entry.get("matcher", "") for entry in self.settings.get("hooks", {}).get("PreToolUse", [])]
        guarded = [m for m in matchers if hook.CREATE in m.split("|") and hook.READ in m.split("|")]
        self.assertEqual(len(guarded), 1)
        entry = next(e for e in self.settings["hooks"]["PreToolUse"] if e.get("matcher") == guarded[0])
        self.assertIn("vercel-preview-deploy.py", entry["hooks"][0]["command"])


if __name__ == "__main__":
    unittest.main()
