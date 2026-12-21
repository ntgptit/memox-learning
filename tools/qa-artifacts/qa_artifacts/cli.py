"""Command line: validate | report [--check] | stats | parity-sync."""
from __future__ import annotations

import argparse
import os
import sys

from .model import load
from .report import generate, metrics
from .validate import validate


def _root() -> str:
    here = os.path.abspath(os.path.dirname(__file__))
    return os.path.abspath(os.path.join(here, "..", "..", ".."))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="qa_artifacts")
    parser.add_argument("--root", default=_root())
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("validate")
    report = sub.add_parser("report")
    report.add_argument("--check", action="store_true", help="fail if the generated files are stale")
    sub.add_parser("stats")
    sub.add_parser("parity-sync", help="add/refresh rows of docs/qa/lexilize-parity from the Lexilize ARP")
    args = parser.parse_args(argv)
    repo = load(args.root)

    if args.command == "validate":
        problems = validate(repo)
        for p in problems:
            print(p)
        print(f"{len(problems)} problem(s)")
        return 1 if problems else 0
    if args.command == "parity-sync":
        from . import parity

        for path in parity.sync(args.root):
            print(f"wrote {os.path.relpath(path, args.root)}")
        return 0
    if args.command == "stats":
        for key, value in metrics(repo)["counts"].items():
            print(f"{key}: {value}")
        return 0
    stale = []
    for rel, text in generate(repo).items():
        path = os.path.join(args.root, rel)
        current = open(path, encoding="utf-8").read() if os.path.exists(path) else None
        if args.check:
            if current != text:
                stale.append(rel)
        else:
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "w", encoding="utf-8") as handle:
                handle.write(text)
            print(f"wrote {rel}")
    if stale:
        print("stale: " + ", ".join(stale) + " — run `python3 -m qa_artifacts report`", file=sys.stderr)
        return 1
    if args.check:
        print("up to date")
    return 0
