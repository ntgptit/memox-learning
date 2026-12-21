"""Load QA artifacts and the external registries they point at."""
from __future__ import annotations

import glob
import os
from dataclasses import dataclass, field

import yaml


def _load(path: str) -> dict:
    with open(path, encoding="utf-8") as handle:
        return yaml.safe_load(handle) or {}


@dataclass
class Record:
    kind: str
    data: dict
    file: str

    @property
    def id(self) -> str:
        return str(self.data.get("id", ""))


@dataclass
class Repo:
    root: str
    documents: list[Record] = field(default_factory=list)
    modules: list[Record] = field(default_factory=list)
    journeys: list[Record] = field(default_factory=list)
    requirements: list[Record] = field(default_factory=list)
    scenarios: list[Record] = field(default_factory=list)
    test_cases: list[Record] = field(default_factory=list)
    test_data: list[Record] = field(default_factory=list)
    issues: list[Record] = field(default_factory=list)
    batches: list[Record] = field(default_factory=list)
    screens: dict[str, dict] = field(default_factory=dict)
    objects: dict[str, dict] = field(default_factory=dict)
    states: dict[str, dict] = field(default_factory=dict)
    actions: dict[str, dict] = field(default_factory=dict)
    tasks: dict[str, dict] = field(default_factory=dict)

    def path(self, *parts: str) -> str:
        return os.path.join(self.root, *parts)

    def in_scope_screens(self) -> list[dict]:
        return [
            screen
            for screen in self.screens.values()
            if screen.get("lifecycle") == "EXISTING" and screen.get("status") not in ("OUT_OF_SCOPE", "N/A")
        ]


QA_DIR = "docs/qa"
INVENTORY_DIR = "docs/screens"
TASK_GLOB = "docs/implementation/wbs/tasks/*.yaml"


def _records(kind: str, path: str, key: str, root: str) -> list[Record]:
    data = _load(path)
    defaults = {"module": data["module"]} if "module" in data else {}
    defaults.update(data.get("defaults") or {})
    out = []
    for item in data.get(key) or []:
        merged = {**defaults, **item}
        out.append(Record(kind, merged, os.path.relpath(path, root).replace(os.sep, "/")))
    return out


def load(root: str) -> Repo:
    repo = Repo(root=root)
    qa = os.path.join(root, QA_DIR)
    repo.documents = _records("document", os.path.join(qa, "inventory/documents.yaml"), "documents", root)
    repo.modules = _records("module", os.path.join(qa, "inventory/modules.yaml"), "modules", root)
    repo.journeys = _records("journey", os.path.join(qa, "inventory/journeys.yaml"), "journeys", root)
    for path in sorted(glob.glob(os.path.join(qa, "requirements/*.yaml"))):
        repo.requirements += _records("requirement", path, "requirements", root)
    for path in sorted(glob.glob(os.path.join(qa, "scenarios/*.yaml"))):
        repo.scenarios += _records("scenario", path, "scenarios", root)
    for path in sorted(glob.glob(os.path.join(qa, "test-cases/**/*.yaml"), recursive=True)):
        repo.test_cases += _records("test_case", path, "test_cases", root)
    for path in sorted(glob.glob(os.path.join(qa, "test-data/*.yaml"))):
        repo.test_data += _records("test_data", path, "test_data", root)
    repo.issues = _records("issue", os.path.join(qa, "issues/issues.yaml"), "issues", root)
    repo.batches = _records("batch", os.path.join(qa, "batches/batches.yaml"), "batches", root)

    inventory = os.path.join(root, INVENTORY_DIR)
    repo.screens = {s["id"]: s for s in _load(os.path.join(inventory, "screens.yaml")).get("screens", [])}
    repo.objects = {o["id"]: o for o in _load(os.path.join(inventory, "objects.yaml")).get("objects", [])}
    repo.states = {s["id"]: s for s in _load(os.path.join(inventory, "screen-states.yaml")).get("states", [])}
    repo.actions = {a["id"]: a for a in _load(os.path.join(inventory, "actions.yaml")).get("actions", [])}
    for path in sorted(glob.glob(os.path.join(root, TASK_GLOB))):
        for task in _load(path).get("tasks") or []:
            repo.tasks[task["id"]] = task
    return repo
