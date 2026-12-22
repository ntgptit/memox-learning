#!/usr/bin/env python3
"""PreToolUse hook: a Vercel preview deploy of this repo runs without asking; any other deploy is refused (owner, 2026-12-10).

Pushes do not create Vercel deployments here, so after each merge into an integration branch the Lead creates one by hand
with `mcp__Vercel__create_deployment` and follows it with `mcp__Vercel__get_deployment`. The owner
asked that a preview deploy stop asking. A hook's "allow" alone does not stop the cloud app's prompt for an MCP tool, so both
tools are in `permissions.allow` of `.claude/settings.json` (defect 2026-12-10-preview-deploy-still-asked-owner) and this hook
narrows that rule. It answers "allow" only for:

- `mcp__Vercel__get_deployment` (reads the state of a deployment);
- `mcp__Vercel__create_deployment` of the project below, from a GitHub ref of ntgptit/memox-learning other than `main`, with no
  `target` (or `target: "preview"`), no custom environment, no redeploy of an existing deployment and no uploaded files.

Production (`target` set, ref `main`), a custom environment, a redeploy (`deploymentId`, which inherits the old target), a
file upload, another project or input that cannot be read get "deny" (not "ask", so the allow rule can never let one through):
the agent asks the owner in chat and the owner runs it, or changes this hook, for that one case.
"""
import json
import sys

PROJECT_ID = "prj_kJ2B9L1vw5q21oCi8UkshtrnOAtF"
REPO = ("ntgptit", "memox-learning")
PROTECTED_REFS = {"main"}
CREATE = "mcp__Vercel__create_deployment"
READ = "mcp__Vercel__get_deployment"


def preview_problem(tool_input: dict) -> str | None:
    """Returns why the call is not a preview deploy of this repo, or None when it is."""
    body = tool_input.get("requestBody")
    if not isinstance(body, dict):
        return "no requestBody"
    if body.get("target") not in (None, "", "preview"):
        return f"target {body.get('target')!r}"
    if body.get("customEnvironmentSlugOrId"):
        return "custom environment"
    if body.get("deploymentId"):
        return "redeploy of an existing deployment"
    if body.get("files"):
        return "uploaded files instead of a git source"
    if body.get("project") != PROJECT_ID:
        return f"project {body.get('project')!r}"
    source = body.get("gitSource")
    if not isinstance(source, dict) or source.get("type") != "github":
        return "not a GitHub source"
    if (source.get("org"), source.get("repo")) != REPO:
        return f"repository {source.get('org')}/{source.get('repo')}"
    ref = source.get("ref")
    if not ref or ref in PROTECTED_REFS:
        return f"ref {ref!r}"
    return None


def decide(payload: dict) -> tuple[str, str] | None:
    """(decision, reason) for a Vercel deploy tool, None for any other tool."""
    tool = payload.get("tool_name", "")
    if tool == READ:
        return "allow", "Reading a deployment's state (owner 2026-12-10: preview deploys do not ask)."
    if tool != CREATE:
        return None
    tool_input = payload.get("tool_input")
    problem = preview_problem(tool_input if isinstance(tool_input, dict) else {})
    if problem is None:
        return "allow", "Preview deploy of a non-main branch of this repo (owner 2026-12-10: preview deploys do not ask)."
    return "deny", f"Not a plain preview deploy ({problem}): ask the owner in chat; production, redeploys and anything else are the owner's call."


def emit(decision: str, reason: str) -> None:
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": decision, "permissionDecisionReason": reason}}))


def main() -> int:
    # Registered only for the two Vercel tools: input that cannot be read is denied, never left to the permissions.allow rule.
    try:
        payload = json.loads(sys.stdin.buffer.read().decode("utf-8", "replace") or "{}")
    except (json.JSONDecodeError, ValueError):
        payload = None
    if not isinstance(payload, dict):
        emit("deny", "The hook could not read the tool call: ask the owner in chat.")
        return 0
    result = decide(payload)
    if result is not None:
        emit(*result)
    return 0


if __name__ == "__main__":
    sys.exit(main())
