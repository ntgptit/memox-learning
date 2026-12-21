#!/usr/bin/env python3
"""PreToolUse hook: every tool that starts a subagent inside this session asks the owner first (owner, 2026-12-02).

Superpowers runs on its own (its SessionStart hook loads `using-superpowers`), and several of its steps dispatch a subagent:
the builder check of `brainstorming`, `subagent-driven-development`, `dispatching-parallel-agents`, the reviewer of
`requesting-code-review`. The owner decides each one. This hook answers "ask" for the tools that start a subagent or workflow (Agent, Task,
Workflow), so the permission prompt shows even when the session approves tools on its own; `permissions.ask` in
settings.json says the same. Without the owner's yes, the work is done inline in this session (CLAUDE.md, "Subagent và
agent team").

Cloud child sessions (`mcp__claude-code-remote__create_session`) are not gated here (owner, 2026-12-09): a team Lead the
owner started with /agent-team creates them on its own, at most 3 running at once; the rule lives in CLAUDE.md and the
`agent-team` skill.

Any other tool, or input that cannot be read, passes through untouched (exit 0, no output): the hook never blocks a session.
"""
import json
import sys

AGENT_TOOLS = {"Agent", "Task", "Workflow"}


def main() -> int:
    try:
        payload = json.loads(sys.stdin.buffer.read().decode("utf-8", "replace") or "{}")
    except (json.JSONDecodeError, ValueError):
        return 0
    tool = payload.get("tool_name", "")
    if tool not in AGENT_TOOLS:
        return 0
    reason = (
        f"{tool} starts another agent. Owner decision 2026-12-02: every subagent or workflow needs the "
        "owner's confirmation; without it, do the step inline in this session (CLAUDE.md, 'Subagent và agent team')."
    )
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "ask", "permissionDecisionReason": reason}}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
