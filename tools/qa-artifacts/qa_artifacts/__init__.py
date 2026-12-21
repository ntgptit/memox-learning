"""Validator and report generator for StudyBloom QA artifacts (docs/qa).

Reads only documents: docs/qa/**, docs/screens/*.yaml (to check screen, state, action and object IDs)
and docs/implementation/wbs/tasks/*.yaml (to check task IDs). It never reads application code and never writes an
expected result.
"""
