# Excel compatibility Implementation Plan

Goal: Preserve the supplied APK workbook tree and both cell columns through database and XLSX round trips.
Architecture: depth-aware row parser/serializer; atomic existing repositories; lazy XLSX adapter; extend current UI.
Tech Stack: TypeScript, PowerSync SQLite, existing SheetJS/read-excel-file, Vitest/Playwright.
Spec: user implementation requirements and ../specs/2026-11-08-excel-hierarchy-design.md.

Constraints: no schema changes, no deduplication, no changes to plain CSV contract, Vietnamese/English messages.
Review focus: reserved character text, malformed depths, separate bilingual names, empty categories, rollback.

- [x] Golden fixture and failing parser/serializer tests: original rows 3395, root 1, children 105, cards 3289, exact two-column round trip.
- [x] Implement domain/excel-hierarchy.ts with explicit stack, typed row errors, one root (or named implicit root), escaped reserved text, deterministic serialization.
- [x] Implement data/excel-hierarchy.ts: existing workbook dependency, atomic ordered persistence and export snapshot; real SQLite rollback/round-trip tests.
- [x] Extend import screen format recognition, compact tree preview, errors/results; add separate XLSX export menu action preserving CSV.
- [x] Run focused tests, original fixture through DB/export/independent reader, typecheck/lint/full unit suite/build and focused e2e; record results and limitations in format doc and WBS.
