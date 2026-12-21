# Excel hierarchy import/export

## Evidence and mapping

Primary fixture: `apps/web/tests/fixtures/korean-vocabulary.xlsx`, copied unchanged from the user-supplied APK export `한국어 어휘.xlsx`.
SHA-256: `5e5f12b8a7097a205ec7958536fcd6cc268e2098f47768cff56909421562be88`.
One worksheet, 3,395 populated rows: one root, 5/25/75 child headings at depths 1/2/3, 3,289 cards. Row 2507 contains distinct labels `*Lexis_Korea` and `*Lexis_Korean`.

The user confirmed `#` means a root folder. Decompiled `ExcelImportViewModel.isHeader`, `detectHeaderLevel`, `createSubCategory` confirm consecutive leading stars in either selected word column determine child depth. `XLSExporter.exportCategory` confirms depth-first traversal (direct cards before children), child headings in each language's WORD column, and an XLSX workbook. That exporter version does not emit the root `#`; the supplied workbook and user's clarification take precedence. APK calls them categories; MemoX stores every root/child as an existing deck with `parent_id` and two language-specific names. No schema change.

## Supported contract

- Separate Excel hierarchy mode in the existing import preview. Marker-bearing files are recognized automatically; pasted content can opt into the mode. Existing plain CSV/TSV/XLS/XLSX import and CSV export remain available.
- Exactly one worksheet in compatibility mode, no conventional column header. The existing column mapping selects two word columns; any other columns are intentionally not imported, consistent with the two-side-only policy.
- `#Name` creates the sole root; `*Name`, `**Name`, etc. create children at those depths using a stack. A heading may have a name only on one side; the empty other label stays empty, rather than being filled or discarded. Two populated sides must have the same marker depth/type.
- Without `#`, an explicit root name (or filename in file mode) supplies an implicit root. Export always writes the root marker. A second root is rejected. These are deliberate deterministic boundaries; multiple roots/sheets are not verified original behavior.
- Sibling/ancestor transitions preserve structure. Missing intermediate parents, empty heading names and conflicting markers are errors with row information. Empty intermediate categories are retained.
- Ordinary rows belong to the active category. Blank rows and rows missing a word are skipped and counted. Duplicates are never merged. Each import creates fresh IDs; importing the same file twice creates two independent trees.
- Leading/trailing cell whitespace is rejected in this mode: repositories trim it, so accepting it would conceal data loss. Internal whitespace, line breaks, Unicode and punctuation are preserved. Numeric/date/boolean cells are converted to text; numeric formatting and cell types are not a raw-preservation contract. Formula cells are rejected rather than trusting cached calculations.
- Reserved literal text beginning with `#`, `*` or backslash can be escaped with a leading backslash. This applies to card cells and names after the heading prefix. Export adds the escape automatically. This convention is a MemoX extension, not verified as understood by the APK. Unescaped marker-like ordinary data with conflicting sides raises an error; choose plain mode for unrelated tables.
- Deck names (root and headings) longer than 120 characters per side are rejected with their row (`nameTooLong`, checked in `import-csv-screen.tsx` against `DECK_NAME_MAX_LENGTH`, BUSINESS_RULES §6b); a root name taken from the file name is cut to 120 instead.
- Existing limit: 5,000 input rows, including markers/blanks and a synthesized root when absent. Export validates reimportability under the same limit. This is a safety boundary, not an APK or fixture format limit.

## Persistence and export

`domain/excel-hierarchy.ts`: pure parser, typed row errors, serializer. `data/excel-hierarchy.ts`: lazy existing SheetJS dependency, repository-based atomic import and consistent SQLite snapshot export. Existing repositories generate UUIDs, card sides, initial Box 0 progress and PowerSync-queued writes. Increasing creation timestamps derived from input row positions retain category/card ordering without an ordinal migration. A failed import rolls back every root, child, card, side and progress record.

Export uses existing creation order (`created_at`, then `id` for legacy ties); the deck list's alphabetical display order is not the file order. It includes empty descendants. Subtrees with a different language pair are rejected, since one workbook's two columns cannot represent multiple language pairs safely. Existing CSV export still covers the selected deck's direct cards and chosen optional columns.

Hierarchical Excel export writes one `Sheet0`, two text columns, no table header, and a sanitized `.xlsx` filename based on the selected root. Selecting a child for export makes it the new workbook root. Formula-looking card text is explicitly written as a string. Styles, bold fonts, ZIP metadata and byte-for-byte workbook equality are not preserved or required for hierarchy recognition.

## Verification

Permanent tests:
- `domain/excel-hierarchy.test.ts`: root/depth/parent/sibling relationships, empty parents, two labels, repeated vocabulary, order, invalid roots/depths, escaping and limits.
- `data/excel-hierarchy.test.ts`: original fixture hash/counts, every A/B cell through parser → SQLite → XLSX → independent `read-excel-file` reader → reimport; duplicate import; rollback after a later card fails; formulas and multiple sheets.
- `screens/import-csv-screen.test.tsx`: existing workflow regressions, compact APK preview, persisted child/card counts, implicit-root naming and malformed depth validation.
- `e2e/excel-hierarchy.spec.ts`: original file through actual import UI and download, exact exported A/B comparison on desktop/mobile. `e2e/csv-import.spec.ts` protects existing formats.

For this fixture, zero A/B cell or semantic-tree loss is the target and is asserted, not inferred from counts alone. Blank/incomplete rows, styling, extra optional columns and non-text cell formatting are outside exact raw-cell preservation. Original APK runtime reimport has not been executed; do not equate automated MemoX round trips with proof of all APK versions.

### Executed verification — 2026-11-08

| Check | Result |
|---|---|
| `pnpm --filter @memox/web test src/features/import` | PASS: 11 files, 76 tests at that checkpoint |
| Final domain/data/screen/token-guard focused run | PASS: 4 files, 37 tests, including subsequent review regressions |
| Original-file SQLite and independent-reader round trip | PASS: 3,395 A/B rows exactly equal; one root, 105 children, 3,289 cards; second import produces 212 decks/6,578 cards without merging |
| Whole application `pnpm --filter @memox/web test` | 147 files/1,155 tests passed; two failures in the concurrently edited domain regression and token guard. Both corrected and rerun in the final 37/37 PASS run. Full suite was not repeated after those focused fixes. |
| Playwright original XLSX plus existing CSV/XLSX/TSV workflow | PASS: 6 tests, desktop and mobile |
| Playwright original XLSX after preview/escape changes | PASS: 2 tests, desktop and mobile, exact downloaded-cell comparison |
| Final `pnpm build` | PASS (includes TypeScript compilation) |
| Final `pnpm --filter @memox/web lint` | Exit 0; four pre-existing warnings in split card, review gestures, SRS dialog and deck-detail effect |
| `git diff --check` | PASS |

Browser runner notes: default sandbox denied localhost and bundled Playwright browsers were absent. Tests succeeded outside the sandbox with installed `/usr/bin/chromium` using a temporary configuration overriding `use.launchOptions.executablePath` and `--no-sandbox`. A dummy `VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_e2e` and the example Supabase URL enabled the existing mocked sign-in helper; all backend traffic was intercepted. Initial unconfigured runs skipped tests; those are not counted as passes. The temporary config was removed. No real credentials or backend writes were used.

Review regressions resolved: literal marker-prefixed category names, implicit-root naming when parsing initially fails, and counting a synthesized root against the row budget (4,999 data rows + root fits; 5,000 + root is rejected before persistence). Serializer uses an explicit work stack as well as the parser; 1,500 nested levels are tested without recursive stack overflow.
