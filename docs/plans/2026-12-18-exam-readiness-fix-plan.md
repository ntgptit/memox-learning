# Sửa khối Readiness của Exam Hub — kế hoạch triển khai (WBS)

> **For agentic workers:** chạy bằng superpowers:executing-plans trong phiên (CLAUDE.md: không mở subagent khi chủ dự án chưa xác nhận). Bước dùng checkbox `- [ ]`.

**Goal:** Khối "Mục tiêu & độ sẵn sàng" trên `/exams` tính đúng từ dữ liệu thật (BUG-01, 02, 07, 08, 09).

**Architecture:** Hàm thuần mới `domain/local-readiness.ts` chọn lượt và tính dạng bài yếu từ lịch sử cục bộ; `ExamBackend.readReadiness?` gói một lần đọc; Hub đọc qua `useExamRead`; `readiness.ts` nhận ngày địa phương; dialog chọn format.

**Tech Stack:** React 19, TypeScript, PowerSync SQLite (test bằng `SqliteTestDatabase`), Vitest, shadcn (`components/ui/select`).

**Spec:** [`2026-12-18-exam-readiness-fix-design.md`](2026-12-18-exam-readiness-fix-design.md)

## Global Constraints

- Không đổi schema, migration, `powersync/sync-config.yaml`, `schema.ts`.
- Không SQL mới trong TypeScript; không `ON CONFLICT` (sổ lỗi `2026-12-16-exam-sqlite-upsert-on-powersync-views`).
- Không comment trong `apps/web/src` (ADR 0010). Chuỗi hiển thị qua `useT()`, đủ vi/en/ko.
- `date-fns` import theo subpath (`date-fns/format`).
- Không viết cứng số câu, điểm, ngưỡng cấp (`features/exams/AGENTS.md`).
- Đọc lại khi `formatId` đổi giữa chừng không được hiện kết quả cũ (sổ lỗi `2026-12-16-exam-mastery-r1-adversarial-gaps`): dùng `useExamRead` (đã bỏ kết quả của lần đọc cũ).

## Review Focus

1. Lượt cùng format nhưng khác thang điểm (scale đổi phiên bản) → chỉ dùng các lượt cùng thang với lượt mới nhất. Test ở Task 2.
2. Đề của lượt đã xoá khỏi máy → điểm vẫn tính, phần dạng bài bỏ lượt đó, không ném lỗi. Test ở Task 3.
3. Lượt thi thử một phần (Nghe/Đọc) hoặc Luyện tập → không vào năng lực hiện tại. Test ở Task 2.
4. Ngày thi đúng hôm nay khi giờ UTC còn ở hôm qua (01:00 KST) → "hôm nay". Test ở Task 1 (ngày được truyền vào dạng `yyyy-MM-dd`).
5. Mục tiêu của format không còn đề trên máy → không chọn làm mục tiêu đang theo. Test ở Task 1.

## WBS

| ID | Việc | Phụ thuộc | Lỗi | Trạng thái |
|---|---|---|---|---|
| RDY-1 | Domain `readiness.ts`: ngày thi địa phương, `activeExamTarget` | — | 07, 08 | ✅ |
| RDY-2 | Domain `local-readiness.ts`: chọn lượt và thang điểm | — | 01, 02 | ✅ |
| RDY-3 | Domain `local-readiness.ts`: dạng bài yếu | RDY-2 | 09 | ✅ |
| RDY-4 | Dữ liệu: `readReadiness` trên store và backend, test SQLite | RDY-2, 3 | 01, 02, 09 | ✅ |
| RDY-5 | Hub + thẻ + dialog chọn format, i18n | RDY-1, 4 | 07, 08 | ✅ |
| RDY-6 | Sổ đăng ký, sổ lỗi, WBS, kiểm chứng trước merge | RDY-5 | — | ✅ |

## Việc theo dõi (ngoài phạm vi đợt này)

- Arena: khối nộp bài hiện "chưa có lượt" trong lúc `attemptsRead` của `exam-arena-screen.tsx` đang tải (cùng pattern `transient-state-as-stable`, sổ lỗi `2026-12-18-exam-readiness-card-flashes-empty-score`).
- Các lỗi còn lại của review 2026-12-18 chưa làm: BUG-03, 04, 05, 06, 10, 11 (UX), 12, 13, 14, 15, 16, 17, 18.
- Review PR #916 (RDY-REV-01..08): đã sửa 01, 02, 03, 04, 05, 07, 08. Còn lại:
  - RDY-REV-06: toàn Hub còn đọc lặp (`listPublished` theo từng format, `featuresOf` đọc lại nội dung đề). Phần đọc readiness mới đã đọc mỗi thứ một lần. Theo dõi cùng BUG-12.
- Chủ dự án chốt 2026-12-18 (phương án 1), đã làm:
  - Con số của dạng bài yếu là trung bình điểm mất trên mỗi lượt: tổng `points` của câu sai và bỏ trống ÷ số lượt có dạng bài đó và có snapshot (kể cả lượt đúng hết). Chỉ làm tròn khi hiển thị; nhãn "Trung bình mất X điểm/đề".
  - Sprint mở từ readiness so khớp chính xác `normalizeInstruction`.
  - Thẻ không vẽ thanh khi thiếu dữ liệu, và tách hai trường hợp chưa có kết quả với thiếu ngưỡng điểm.
  - Ô chọn cấp chỉ hiện các cấp có band khi đã biết thang điểm; chưa biết thang thì hiện dãy cấp của kỳ thi, vẫn cho lưu và báo chưa đủ dữ liệu.
- Chỗ tương tự từ sổ lỗi, chưa đánh giá:
  - `now` chụp lúc mount ở các màn hạn nộp và nhãn ngày: `home-learning-blocks`, các màn `classes`, `today-screen`, `exam-open/detail/history-screen` (sổ lỗi `2026-12-18-exam-hub-day-frozen-at-mount`).
  - `pending` cục bộ ở `exam-note-dialog`, `exam-open-view`, `exam-detail-stage`, `exam-attempts-tab` (sổ lỗi `2026-12-18-exam-target-dialog-format-switch-while-saving`).

---

### Task 1 (RDY-1): ngày thi và mục tiêu đang theo

**Files:** Modify `apps/web/src/features/exams/domain/readiness.ts`; Test `domain/readiness.test.ts`.

**Interfaces — Produces:**
- `type ExamDay = { kind: 'upcoming'; days: number } | { kind: 'today' } | { kind: 'past' }`
- `examDayOf(examDate: string | null, todayKey: string): ExamDay | null` (thay `daysUntil`; `examDate` và `todayKey` dạng `yyyy-MM-dd`, ngày không hợp lệ → `null`)
- `ExamReadiness.examDay: ExamDay | null` (thay `daysRemaining`)
- `recommendDailyMinutes(base, scoreGap, maxScore, examDay: ExamDay | null)`: độ gấp ×2 khi `today` hoặc `days ≤ 7`, ×1.5 khi `days ≤ 30`, `past`/`null` → ×1
- `computeExamReadiness(target, attempts, levelBands, weakGroups, todayKey: string)`
- `activeExamTarget(targets: readonly ExamTarget[], formatIds: readonly string[]): ExamTarget | null`

- [ ] Viết test: `examDayOf('2026-12-18','2026-12-18')` → `{kind:'today'}`; `('2026-12-17','2026-12-18')` → `past`; `('2026-11-01','2026-12-18')` → `past`; `('2026-12-25','2026-12-18')` → `{kind:'upcoming',days:7}`; `('x','2026-12-18')` → `null`. `activeExamTarget` chọn `updatedAt` mới nhất, bỏ mục tiêu có format không trong danh sách, rỗng → `null`. Sửa test cũ dùng `daysUntil`/`nowIso`.
- [ ] Chạy `pnpm --filter @memox/web exec vitest run src/features/exams/domain/readiness.test.ts` → FAIL.
- [ ] Cài đặt; chạy lại → PASS.
- [ ] Commit `fix(exams): readiness exam day by local calendar date and latest target (BUG-07, BUG-08)`.

### Task 2 (RDY-2): chọn lượt và thang điểm

**Files:** Create `apps/web/src/features/exams/domain/local-readiness.ts`; Test `domain/local-readiness.test.ts`.

**Interfaces — Consumes:** `HistoryEntry` (`local-exam-records.ts`), `FormatRow`, `ScoringBand & { scaleId }`, `ReadinessAttempt`, `LevelBand`.
**Produces:**
- `readinessSelection(history: readonly HistoryEntry[], formats: readonly FormatRow[], formatId: string, bands: readonly (ScoringBand & { scaleId: string })[]): { entries: HistoryEntry[]; attempts: ReadinessAttempt[]; levelBands: LevelBand[] }`
- Lọc: `mode === 'mock'`, `skill === null`, `result !== null`, `submittedAt !== null`, format khớp (`formatIdOf`). Sắp `submittedAt` giảm dần. Thang = `scaleId` + `blueprintVersion` của lượt mới nhất; giữ tối đa `RECENT_ATTEMPTS` (3, export từ `readiness.ts`) lượt cùng thang. `levelBands` = band của `scaleId` đó, `level > 0`. `attempts` mang `submittedAt` thật.

- [ ] Test: 4 lượt cùng thang 260/140/150/160 → `attempts` là 160,150,140 và `computeExamReadiness` cho `currentScore` 150; một lượt khác `scaleId` mới hơn → chỉ lượt cùng thang của lượt mới nhất; lượt `practice` và lượt `skill: 'listening'` bị bỏ; band của thang khác không vào `levelBands`; không có lượt → `attempts: []`, `levelBands: []`.
- [ ] FAIL → cài đặt → PASS (`vitest run src/features/exams/domain/local-readiness.test.ts`).
- [ ] Commit `fix(exams): readiness from the three latest whole mock attempts on one scale (BUG-01, BUG-02)`.

### Task 3 (RDY-3): dạng bài yếu

**Files:** Modify `domain/local-readiness.ts`, test cùng file.

**Produces:** `readinessWeakGroups(entries: readonly HistoryEntry[], snapshotOf: (versionId: string) => JsonObject | null): ReadinessWeakGroup[]`
- Với mỗi lượt có snapshot: đi qua `snapshot.groups[].questions[].ref`, ghép với `result.detail` (`ref`, `correct`, `points`). Khoá gộp = `${skill}:${normalizeInstruction(instruction)}` (import từ `micro-sprint.ts`); `instruction` hiển thị bỏ tiền tố `[n~m]` như `weakestGroups`; `ref` = khoá gộp. `pointsPerQuestion` = tổng `points` ÷ số câu. Nhóm có instruction rỗng thì bỏ.

- [ ] Test: hai lượt hai đề có cùng dạng "[1~2] 알맞은 것을 고르십시오" (khác ref nhóm) gộp thành một nhóm, `right/total` cộng dồn; snapshot `null` → bỏ lượt đó không lỗi; `leveragesOf` trên kết quả trả 2 dạng theo `estimatedGain`.
- [ ] FAIL → cài đặt → PASS.
- [ ] Commit `fix(exams): weak question types for readiness from real results (BUG-09)`.

### Task 4 (RDY-4): đọc readiness từ máy

**Files:** Modify `data/exam-local-store.ts`, `data/exam-backend.ts`; Test `data/exam-local-store.test.ts`.

**Produces:**
- `interface ReadinessData { attempts: ReadinessAttempt[]; levelBands: LevelBand[]; weakGroups: ReadinessWeakGroup[] }` (trong `local-readiness.ts`)
- store: `readReadiness(formatId: string): Promise<ReadinessData>` — `history()`, `formats()`, `bands()` mỗi thứ một lần; `content()` cho từng `versionId` khác nhau trong `entries` (≤ 3).
- `ExamBackend.readReadiness?: (formatId: string) => Promise<ReadinessData>`; backend thiết bị gọi store; backend server không khai báo.

- [ ] Test (SQLite thật, dùng `device()` sẵn có): làm và nộp một lượt mock cả đề rồi `readReadiness('format-1')` → 1 attempt đúng điểm, `levelBands` = band của `scale-1` (`[{level:1,minTotal:2},{level:2,minTotal:5}]`), `weakGroups` có nhóm câu sai.
- [ ] FAIL → cài đặt → PASS (`vitest run src/features/exams/data/exam-local-store.test.ts`).
- [ ] Commit `feat(exams): read readiness inputs from the device in one pass`.

### Task 5 (RDY-5): Hub, thẻ, dialog

**Files:** Modify `screens/exam-hub-screen.tsx`, `ui/exam-hub-view.tsx`, `ui/exam-readiness-card.tsx`, `ui/exam-target-dialog.tsx`, `l10n/messages/exams.ts`; Test `ui/exam-readiness-card.test.tsx`, `ui/exam-target-dialog.test.tsx`, `ui/exam-hub-view.test.tsx`.

**Consumes:** Task 1, Task 4.
**Produces:**
- Hub: `formatIds = data.formats.map(id)`; `target = activeExamTarget(examTargets.targets, formatIds)`; `readinessFormat = format của target ?? formats[0] ?? null`; đọc `backend.readReadiness?.(formatId) ?? null` qua `useExamRead` khi có target; `todayKey = format(new Date(), 'yyyy-MM-dd')` (`date-fns/format`).
- `ExamHubView` thêm prop `targets: readonly ExamTarget[]`; truyền `formats` và `targets` cho dialog.
- `ExamTargetDialogProps`: thêm `formats: readonly ExamFormat[]`, `targets: readonly ExamTarget[]`; giữ `format` làm format mở đầu; bỏ `initial` (tính từ `targets` theo format đang chọn). `Select` chỉ hiện khi `formats.length > 1`; `TargetForm` có `key={format.id}`.
- Thẻ: `examDay.kind` `today` → `exam.readiness.examToday`; `upcoming` → `countdown`; `past` → `exam.readiness.examPast` (vi "Ngày thi đã qua", en "Exam date has passed", ko "시험일이 지났습니다"). Nhãn chọn format `exam.target.formatLabel` (vi "Kỳ thi", en "Exam", ko "시험").

- [ ] Test: thẻ với `examDay: {kind:'past'}` hiện "Ngày thi đã qua", không hiện "hôm nay"; dialog với 2 format: chọn format thứ hai rồi Lưu → `onSave` nhận `formatId` của format thứ hai và mức cấp của nó; 1 format → không có ô chọn. Sửa test cũ theo prop mới.
- [ ] FAIL → cài đặt → PASS (vitest ba file).
- [ ] `pnpm --filter @memox/web run typecheck` và `run lint` sạch.
- [ ] Commit `fix(exams): hub readiness reads real history, target dialog picks the exam (BUG-07)`.

### Task 6 (RDY-6): sổ sách và kiểm chứng

- [ ] Sổ đăng ký (skill `screen-registry`): state ngày thi đã qua của thẻ readiness, hành động chọn format của `SCR-C-EXAM-TARGET`; `ui_inventory validate` + `generate`.
- [ ] Sổ lỗi (skill `defect-log`): `2026-12-18-exam-readiness-wrong-inputs` (01, 02, 09), `2026-12-18-exam-target-format-fixed` (07), `2026-12-18-exam-day-utc-and-past` (08); `check --generated`, `generate`.
- [ ] WBS: ghi chú vào `WBS-EXM-P2-05/06` của `docs/plans/exam-mastery-wbs.md`; đánh dấu bảng WBS ở trên.
- [ ] Merge `origin/main` mới nhất, `pnpm gate`; `pnpm verify:site --route /exams --final yes` (route đổi giao diện).
- [ ] Commit, push `claude/busy-mayer-pryxf9`.
