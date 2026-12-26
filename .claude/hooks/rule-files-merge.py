#!/usr/bin/env python3
"""PreToolUse hook: a merge into main that changes the repo's rule files asks the owner (owner, 2026-12-26).

The rule files are the ones that decide what a pull request may do: the guard of the ebook package with its config (the
series rules of ADR-0014 and ADR-0015, the layer and pattern rules of ADR-0011 and ADR-0016), the structure checker of the
web app, and this hook with its registration. A branch that edits them edits its own
referee, so a Reviewer session's PASS is not enough for that merge: only the owner approves it (AGENTS.md, "Merge và CI").

The hook looks at the two ways a branch reaches main: a pull request merged through GitHub (`gh api -X PUT
.../pulls/<n>/merge`, `.../ccr/auto_merge`, `gh pr merge`, the GitHub merge tool) and a push whose destination is main.
It lists the files the merge changes; when one is a rule file it answers "ask", so the permission prompt shows even in a
session that approves tools on its own. When the files cannot be listed it asks too. Every other command, and input that
cannot be read, passes through untouched (exit 0, no output): the hook never blocks a session.

Tests: `python3 -m unittest discover -s .claude/hooks -p 'test_*.py'`.
"""
import json
import re
import subprocess
import sys

PROTECTED_FILES = {
    "packages/ebook-templates/series-conformance.json",
    "scripts/check-structure.mjs",
    ".claude/hooks/rule-files-merge.py",
    ".claude/settings.json",
}
PROTECTED_PREFIXES = (
    "packages/ebook-templates/tests/series-conformance",
    "packages/ebook-templates/tests/architecture-guard",
)

MERGE_TOOL = "mcp__github__merge_pull_request"
PR_MERGE_API = re.compile(r"repos/([\w.-]+/[\w.-]+)/pulls/(\d+)/(?:ccr/auto_merge|merge)(?![\w/])")
GH_PR_MERGE = re.compile(r"\bgh\s+pr\s+merge\b([^;&|\n]*)")
GIT_PUSH = re.compile(r"\bgit(?:\s+(?:-[cC]\s+\S+|--[\w-]+(?:=\S+)?))*\s+push\b([^;&|\n]*)")
MAX_PAGES = 30


def protected(files):
    return sorted(path for path in set(files) if path in PROTECTED_FILES or path.startswith(PROTECTED_PREFIXES))


def push_source(arguments, current_branch):
    """The ref a `git push` sends to main, or None when it does not push to main."""
    tokens = [token.strip("'\"") for token in arguments.split()]
    if "--all" in tokens or "--mirror" in tokens:
        return "main"
    refspecs = [token for token in tokens if not token.startswith("-")][1:]
    if not refspecs:
        return "HEAD" if current_branch() == "main" else None
    for refspec in refspecs:
        source, colon, destination = refspec.lstrip("+").partition(":")
        if (destination if colon else source).removeprefix("refs/heads/") == "main":
            return source
    return None


def merge_target(payload, current_branch):
    """What the tool call merges into main: a pull request, a push, or None."""
    tool, tool_input = payload.get("tool_name", ""), payload.get("tool_input") or {}
    if tool == MERGE_TOOL:
        number = tool_input.get("pullNumber", tool_input.get("pull_number"))
        return {"kind": "pr", "repo": f"{tool_input.get('owner')}/{tool_input.get('repo')}", "number": number}
    command = tool_input.get("command") if tool == "Bash" else None
    if not isinstance(command, str):
        return None
    api = PR_MERGE_API.search(command)
    if api and re.search(r"\bput\b", command, re.IGNORECASE):
        return {"kind": "pr", "repo": api.group(1), "number": int(api.group(2))}
    porcelain = GH_PR_MERGE.search(command)
    if porcelain:
        number = re.search(r"(?:^|\s)#?(\d+)(?:\s|$)", porcelain.group(1))
        return {"kind": "pr", "repo": None, "number": int(number.group(1)) if number else None}
    for push in GIT_PUSH.finditer(command):
        source = push_source(push.group(1), current_branch)
        if source is not None:
            return {"kind": "push", "source": source}
    return None


def run(arguments, cwd):
    result = subprocess.run(arguments, cwd=cwd, capture_output=True, text=True, timeout=20, check=False)
    return result.stdout if result.returncode == 0 else None


def origin_repository(cwd):
    url = run(["git", "remote", "get-url", "origin"], cwd) or ""
    found = re.search(r"([\w.-]+/[\w.-]+?)(?:\.git)?\s*$", url)
    return found.group(1) if found else None


def changed_files(target, cwd):
    """The files the merge changes, or None when they cannot be listed."""
    if target["kind"] == "push":
        if not target["source"]:
            return None
        listing = run(["git", "diff", "--name-only", "--no-renames", f"origin/main...{target['source']}"], cwd)
        return None if listing is None else listing.split()
    repository = target["repo"] or origin_repository(cwd)
    if not repository or not target["number"]:
        return None
    files = []
    for page in range(1, MAX_PAGES + 1):
        path = f"repos/{repository}/pulls/{target['number']}/files?per_page=100&page={page}"
        listing = run(["gh", "api", path, "--jq", ".[] | .filename, (.previous_filename // empty)"], cwd)
        if listing is None:
            return None
        names = listing.split("\n")
        files.extend(name for name in names if name)
        if len(names) <= 100:
            return files
    return None


def git_branch(cwd):
    return (run(["git", "rev-parse", "--abbrev-ref", "HEAD"], cwd) or "").strip()


def decide(payload, list_files=changed_files, current_branch=None):
    cwd = payload.get("cwd") or None
    target = merge_target(payload, current_branch or (lambda: git_branch(cwd)))
    if target is None:
        return None
    try:
        files = list_files(target, cwd)
    except (OSError, subprocess.SubprocessError):
        files = None
    what = f"pull request {target['number']}" if target["kind"] == "pr" else f"a push of '{target['source']}'"
    owner_only = "Owner decision 2026-12-26: only the owner approves a merge into main that changes the rule files; a Reviewer PASS is not enough (AGENTS.md, 'Merge và CI'; ADR-0014)."
    if files is None:
        return ("ask", f"This merges {what} into main and the files it changes could not be listed, so the rule files may be among them. {owner_only}")
    hits = protected(files)
    if not hits:
        return None
    return ("ask", f"This merges {what} into main and changes the rule files of the repo: {', '.join(hits)}. {owner_only}")


def main():
    try:
        payload = json.loads(sys.stdin.buffer.read().decode("utf-8", "replace") or "{}")
        decision = decide(payload) if isinstance(payload, dict) else None
    except Exception:  # noqa: BLE001 - a hook that fails must never stop the session
        return 0
    if decision is not None:
        output = {"hookEventName": "PreToolUse", "permissionDecision": decision[0], "permissionDecisionReason": decision[1]}
        print(json.dumps({"hookSpecificOutput": output}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
