# Cài đặt bài thi: kế hoạch triển khai (WP 9.13)

> Thực hiện tuần tự trong một phiên (`superpowers:executing-plans`, chủ dự án 2026-12-17: "thực hiện tuần tự cho đến hết"). Bước dùng checkbox `- [ ]`.

**Mục tiêu:** Trước mỗi lượt, người học chọn chế độ (Phòng thi hoặc Luyện tập) và ba mục của Luyện tập (tính giờ như thi thật, hết giờ tự nộp, kiểm tra từng câu) trong một bảng cài đặt nhớ theo tài khoản; Đề thi mở được cả Luyện tập.

**Kiến trúc:** Cài đặt chốt lúc bắt đầu, ghi vào cột mới `exam_attempts.settings` (JSON, không đổi sau khi tạo) cùng `exam_attempts.active_ms` (giờ đã làm của Luyện tập, chỉ tăng). Luyện tập vẫn không có `deadline_at`, nên mọi nơi đóng lượt quá hạn không đổi. Một hàm domain `attemptRulesOf` biến lượt thành luật màn làm bài (kiểu trả lời, kiểu đồng hồ, tự nộp, nghe tối đa), thay cho các phép thử `mode === 'practice'` rải rác.

**Công nghệ:** React 19, TanStack Router, shadcn (`components/ui`), PowerSync (SQLite), Supabase PostgreSQL (migration + routine), Vitest, test SQL (`pnpm test:db`).

**Đặc tả:** [`docs/product/features/2026-12-17-exam-attempt-settings-design.md`](../product/features/2026-12-17-exam-attempt-settings-design.md)

## Ràng buộc chung

- Không comment trong `apps/web/src` (ADR 0010); chuỗi qua `useT()`, đủ `vi`, `en`, `ko` (`ko`: câu dùng 합니다체, nhãn và nút dùng danh từ).
- Không viết số câu, thời lượng, điểm vào code hay chuỗi: thời lượng đọc từ phiên bản đề (`duration_seconds` của phần).
- SQL của `features/` là file `data/sql/<verb>-<object>.sql` nạp qua `statements.ts`; PowerSync view không nhận `ON CONFLICT`.
- Trong `writeTransaction` chỉ ghi qua `transaction`, đọc hết trước.
- Đổi bảng đồng bộ: migration + `powersync/sync-config.yaml` (cột rõ ràng) + `infrastructure/powersync/schema-exams.ts` + `select-exam-attempt-to-upload.sql` cùng lúc; không sửa migration đã áp; routine sửa ở `supabase/schemas/` cùng migration.
- Điều khiển chỉ dùng `components/ui`; xem component trước khi dùng (skill `ui`).
- Sổ đăng ký màn sửa trước khi viết code giao diện (skill `screen-registry`).
- E2E đang tắt: không viết hay chạy spec e2e.
- Triển khai migration lên Supabase và `sync-config.yaml` lên PowerSync là việc của chủ dự án.

## Điểm cần soát (không task nào tự phủ hết)

1. Lượt Luyện tập cũ (`settings` null) mở lại: phải chạy như "không tính giờ, kiểm tra từng câu", không lỗi parse. Test ở Task 2 (`attemptRulesOf` với `settings: null`) và Task 3 (payload của lượt cũ).
2. Tắt app đột ngột khi Luyện tập có giờ: giờ đã làm mất tối đa một chu kỳ ghi (15 giây). Test ở Task 6 (`usePracticeClock` ghi khi ẩn trang và theo chu kỳ).
3. Hai máy cùng làm một lượt Luyện tập có giờ: `active_ms` chỉ tăng ở cả máy (`MAX`) và server (`greatest`). Test ở Task 1 (SQL) và Task 3 (store).
4. Lượt Luyện tập trên Đề thi không được vào điểm cao nhất, xu hướng, cấp của trang đề. Test ở Task 3 (tổng quan trên máy); báo cáo server đã lọc `mode = 'mock'`.
5. Mở bảng cài đặt lần đầu: nút Bắt đầu khoá tới khi chọn đủ; chọn "Không" ở Tính giờ thì mục con biến mất và không chặn nút. Test ở Task 5.

---

### Task 0: Đặc tả, sổ đăng ký, WBS

**Files:**
- Modify: `docs/product/features/topik-exam-client.md` (bảng chế độ §4, TPK-CLI-10, TPK-CLI-15; thêm TPK-CLI-50..54)
- Modify: `docs/product/features/topik-exam-domain.md` (TPK-KIND-02, sửa 2026-12-17)
- Modify: `docs/product/features/2026-12-17-exam-attempt-settings-design.md` (Đề thi mở cả hai chế độ)
- Modify: `docs/screens/screens.yaml` (SCR-C-EXAM-START: tên "Exam settings sheet", kind `sheet` nếu sổ có, state chưa chọn đủ / cảnh báo Phòng thi; SCR-C-EXAM-ATTEMPT: state "practice overtime", "untimed"), `docs/screens/actions.yaml` nếu hành động Bắt đầu đổi
- Modify: `docs/plans/wbs.md` (WP 9.13)

- [ ] Viết luật: TPK-CLI-50 bảng cài đặt và không mặc định; TPK-CLI-51 tính giờ Luyện tập (giờ chạy thật, dừng khi ẩn, không hạn nộp); TPK-CLI-52 hết giờ tự nộp / vượt giờ; TPK-CLI-53 kiểm tra từng câu bật/tắt; TPK-CLI-54 cài đặt chốt trên lượt, lượt cũ. TPK-KIND-02: Đề thi mở Phòng thi và Luyện tập; Đề luyện tập chỉ Luyện tập; bài giao và lượt thử vẫn theo loại đề.
- [ ] Sửa sổ đăng ký, chạy `PYTHONPATH=tools/ui-inventory python3 -m ui_inventory validate` (lệnh đúng theo skill `screen-registry`) và sinh lại bản sinh.
- [ ] `node scripts/check-structure.mjs` qua; commit `docs(exams): luật cài đặt bài thi và Đề thi mở Luyện tập`.

### Task 1: Database và đồng bộ

**Files:**
- Create: `supabase/migrations/20261217120000_alter_exam_attempts_practice_settings.sql`
- Create: `supabase/schemas/public/functions/exams/fc_exams_assert_learner_attempt_mode.sql`
- Modify: `supabase/schemas/public/functions/exams/fc_exams_save_attempt.sql`
- Modify: `powersync/sync-config.yaml` (dòng `exam_attempts`: thêm `settings, active_ms`)
- Modify: `apps/web/src/infrastructure/powersync/schema-exams.ts` (`settings: column.text`, `active_ms: column.integer`)
- Modify: `apps/web/src/infrastructure/powersync/sql/select-exam-attempt-to-upload.sql`, `supabase-connector.ts` (gửi `settings` đã parse JSON)
- Test: `supabase/tests/sql/exam-kind.test.sql` (hoặc file test mới `exam-attempt-settings.test.sql`), `supabase-connector.test.ts`, `schema-parity.test.ts`

**Interfaces:**
- Produces: cột `exam_attempts.settings jsonb null` (dạng `{"timed": bool, "auto_submit": bool, "check_each": bool, "strict_audio": bool}`; null = lượt cũ), `exam_attempts.active_ms integer not null default 0 check (active_ms >= 0)`; `fc_exams_assert_learner_attempt_mode(p_exam uuid, p_mode text) returns void`.

- [ ] Test SQL đỏ: (a) người học lưu lượt `practice` trên đề `test` → thành công (hiện bị `23514`); (b) `mock` trên đề `practice` → vẫn `23514`; (c) `settings` lưu nguyên khi tạo, lần lưu sau gửi `settings` khác thì không đổi; `settings` không phải object hoặc có khoá lạ → `22023`; (d) `active_ms` 5000 rồi gửi 3000 → còn 5000, gửi 8000 → 8000; âm → `22023`; (e) bài giao và `fc_exams_start_trial` vẫn theo loại đề.
- [ ] Chạy `pnpm test:db` → đỏ đúng chỗ.
- [ ] Migration: thêm hai cột; tạo `fc_exams_assert_learner_attempt_mode` (test → mock hoặc practice; practice → practice; COMMENT metadata theo skill `supabase-routine-conventions`, revoke như hàm cũ); thay `fc_exams_save_attempt` (gọi hàm mới ở nhánh không bài giao, nhận `settings` lúc insert, `active_ms = greatest(a.active_ms, incoming)`). Không đổi `fc_exams_assert_attempt_mode` (bài giao, thử đề vẫn dùng). Cập nhật file `schemas/` khớp migration.
- [ ] Sync config, schema client, câu upload, connector.
- [ ] `pnpm test:db` và `vitest run` của `schema-parity`, `supabase-connector`, `packaged-sql` qua.
- [ ] Commit `feat(db): cài đặt lượt thi và giờ đã làm của Luyện tập`.

### Task 2: Domain luật lượt

**Files:**
- Create: `apps/web/src/features/exams/domain/attempt-settings.ts`, `attempt-settings.test.ts`
- Modify: `apps/web/src/features/exams/domain/exam-model.ts` (`AttemptInfo.settings: AttemptSettings | null`, `AttemptInfo.activeMs: number`, `AttemptInfo.timeLimitMs: number | null`)

**Interfaces:**
- Produces:
  - `interface PracticeSettings { timed: boolean; autoSubmit: boolean; checkEach: boolean }`
  - `interface AttemptSettings { strictAudio: boolean; practice: PracticeSettings | null }`
  - `parseAttemptSettings(raw: unknown): AttemptSettings | null`, `serializeAttemptSettings(settings: AttemptSettings): string` (khoá snake_case như cột DB)
  - `interface AttemptRules { interaction: 'check' | 'save'; clock: 'deadline' | 'countdown' | 'none'; autoSubmit: boolean; strictAudio: boolean }`
  - `attemptRulesOf(attempt: Pick<AttemptInfo, 'mode' | 'settings'>): AttemptRules`
  - `practiceClock(limitMs: number, activeMs: number): { remainingMs: number; overtimeMs: number }`

- [ ] Test đỏ: mock → `{interaction: 'save', clock: 'deadline', autoSubmit: true}`; practice `settings: null` → `{interaction: 'check', clock: 'none', autoSubmit: false, strictAudio: false}`; practice `{timed: true, autoSubmit: false, checkEach: false}` → `{interaction: 'save', clock: 'countdown', autoSubmit: false}`; `autoSubmit` bị bỏ qua khi `timed` false; `strictAudio` chỉ áp cho mock; `practiceClock(60000, 45000)` → `{remainingMs: 15000, overtimeMs: 0}`, `practiceClock(60000, 72000)` → `{0, 12000}`; parse bỏ khoá lạ, trả null khi không phải object.
- [ ] Cài đặt; test qua; commit.

### Task 3: Kho trên máy

**Files:**
- Modify: `apps/web/src/features/exams/data/exam-local-store.ts` (`startAttempt(versionId, mode, skill, assignment?, settings?)`), `exam-backend.ts` (chữ ký `startAttempt` thêm `settings?: AttemptSettings`; thêm `saveActiveTime?: (attemptId: string, activeMs: number) => Promise<void>`), `exam-local-rows.ts` (đọc `settings`, `active_ms`), `domain/local-exam-overview.ts` (điểm của trang Đề thi chỉ tính lượt `mock`)
- Modify SQL: `insert-exam-attempt.sql` (thêm `?9 settings`), `select-exam-attempts.sql` (thêm `a.settings, a.active_ms`)
- Create SQL: `update-exam-attempt-active-time.sql` (`active_ms = MAX(active_ms, ?2)` khi `status = 'in_progress'`)
- Test: `exam-local-store.test.ts`, `local-exam-overview` test có sẵn

**Interfaces:**
- Consumes: Task 2 (`AttemptSettings`, `serializeAttemptSettings`, `parseAttemptSettings`).
- Produces: `AttemptPayload.attempt.settings/activeMs/timeLimitMs` (giới hạn = tổng `duration_seconds` của phạm vi × 1000 khi Luyện tập có giờ, null khi không); `store.saveActiveTime`.

- [ ] Test đỏ: Luyện tập trên Đề thi bắt đầu được (hiện ném `this exam is not taken in this mode`), Phòng thi trên Đề luyện tập vẫn ném; bài giao vẫn theo loại đề; `settings` lưu và đọc lại; lượt cũ có `settings` null; `saveActiveTime` chỉ tăng; `checkAnswer` ném khi `checkEach` false; tổng quan Đề thi bỏ lượt practice khỏi `best`/`trend`.
- [ ] Cài đặt; test qua; commit.

### Task 4: Tuỳ chọn theo tài khoản

**Files:**
- Modify: `apps/web/src/features/preferences/domain/preferences.ts` (+ test)
- Modify: `apps/web/src/features/exams/hooks/use-exam-preferences.ts`; thay `use-exam-room-settings.ts` bằng tuỳ chọn đồng bộ

**Interfaces:**
- Produces khoá: `'exam.start.mode': AttemptMode | null` (fallback null), `'exam.practice.timed': boolean | null`, `'exam.practice.auto_submit': boolean | null`, `'exam.practice.check_each': boolean | null` (fallback null = chưa chọn), `'exam.strict_audio': boolean` (false), `'exam.auto_advance': boolean` (false). Bỏ `'exam.practice_timer'`.
- `useExamPreferences()` trả thêm các khoá trên; lần đầu đọc `memox:exam-room-settings:v1` từ localStorage nếu tài khoản chưa có `exam.strict_audio`/`exam.auto_advance`, ghi sang tuỳ chọn rồi xoá khoá cũ.

- [ ] Test đỏ (parse từng khoá, null là chưa chọn, giá trị sai rơi về fallback; chuyển một lần từ localStorage); cài đặt; test qua; commit.

### Task 5: Bảng cài đặt

**Files:**
- Create: `apps/web/src/features/exams/ui/exam-settings-sheet.tsx` (+ `.test.tsx`), `apps/web/src/features/exams/domain/start-settings.ts` (+ test)
- Modify: `screens/exam-detail-model.ts` (`startChoices` trả lựa chọn của cả hai chế độ cho Đề thi), `screens/use-exam-start.ts` (truyền `AttemptSettings`, lưu tuỳ chọn khi bấm Bắt đầu), `screens/exam-detail-screen.tsx`, `ui/exam-start-dialogs.tsx` (gỡ `ExamStartDialog`), `l10n/messages/exams.ts`
- Lượt thử (`exam-trials`): vẫn chỉ chế độ và phần, không có mục Luyện tập

**Interfaces:**
- Produces: `interface StartDraft { mode: AttemptMode | null; skill: Skill | null; timed: boolean | null; autoSubmit: boolean | null; checkEach: boolean | null; strictAudio: boolean; autoAdvance: boolean }`; `draftFromPreferences(prefs, choices): StartDraft`; `missingChoices(draft): Array<'mode' | 'timed' | 'autoSubmit' | 'checkEach'>`; `settingsOf(draft): AttemptSettings`.

- [ ] Test domain đỏ: tài khoản chưa chọn → thiếu `mode`; chọn Luyện tập → thiếu `timed`, `checkEach`; `timed: true` → thiếu thêm `autoSubmit`; `timed: false` → không đòi `autoSubmit`; Phòng thi → không thiếu gì; chế độ đã lưu mà đề không có (Đề luyện tập, bài giao) → `mode` lấy chế độ duy nhất của đề.
- [ ] Test component đỏ: nút Bắt đầu `disabled` và có dòng "Chọn đủ các mục để bắt đầu" lúc đầu; mục con hiện/ẩn theo Tính giờ; Phòng thi hiện khung cảnh báo; nhãn nút tóm tắt (`· {minutes} phút`, `· Không tính giờ`); `onStart` nhận `AttemptSettings` đúng.
- [ ] Dựng sheet bằng `Sheet` (điện thoại) / `Dialog` (màn rộng) theo mẫu có sẵn trong repo, `ToggleGroup` cho chế độ và Có | Không, `RadioGroup` cho phần, `Switch` cho tuỳ chọn phụ; i18n ba ngôn ngữ; test qua.
- [ ] `pnpm --filter @memox/web run typecheck`, `run lint`; commit.

### Task 6: Màn làm bài theo luật lượt

**Files:**
- Create: `apps/web/src/features/exams/hooks/use-practice-clock.ts` (+ test)
- Modify: `screens/exam-attempt-screen.tsx`, `hooks/use-exam-clock.ts` (gỡ `useElapsedSeconds` nếu không còn ai dùng), `ui/exam-attempt-bars.tsx` (menu ⋮ chỉ còn âm thanh, tự chuyển câu; gỡ mục đồng hồ Luyện tập và "Thi nghiêm"), `ui/exam-attempt-view.tsx` (prop kiểu trả lời lấy từ `rules.interaction`), `l10n/messages/exams.ts`

**Interfaces:**
- Consumes: Task 2 `attemptRulesOf`, `practiceClock`; Task 3 `backend.saveActiveTime`, `AttemptInfo.activeMs/timeLimitMs`.
- Produces: `usePracticeClock({ attemptId, limitMs, initialActiveMs, running, paused, save, onTimeUp }): { remainingMs: number; overtimeMs: number; warningMs: number | null }`; chỉ đếm khi `document.visibilityState === 'visible'` và không `paused`; gọi `save(activeMs)` mỗi 15 000 ms, khi trang ẩn và khi unmount; gọi `onTimeUp` đúng một lần khi `remainingMs` về 0.

- [ ] Test hook đỏ (fake timers): đếm khi hiện, dừng khi ẩn; ghi khi ẩn và theo chu kỳ; bắt đầu từ `initialActiveMs`; `onTimeUp` một lần; sau đó `overtimeMs` tăng.
- [ ] Màn làm bài: `clock === 'deadline'` giữ `useExamClock`; `'countdown'` dùng hook mới, hiển thị `-mm:ss` còn lại rồi `+mm:ss` vượt (nhãn "Vượt giờ"), thông báo "Hết giờ" một lần (vùng `aria-live` có sẵn), tự nộp khi `autoSubmit`; `'none'` hiện nhãn "Không tính giờ". `interaction === 'check'` giữ nút Kiểm tra; `'save'` như Phòng thi nhưng giữ tua/lặp âm thanh của Luyện tập. `strictAudio` lấy từ lượt, không từ tuỳ chọn.
- [ ] Test component sẵn có của màn làm bài sửa theo luật mới; typecheck, lint; commit.

### Task 7: Kết quả có giờ

**Files:**
- Modify: `domain/exam-model.ts` (`AttemptResult.attempt` mang `settings`, `activeMs`, `timeLimitMs`), nơi dựng kết quả trên máy, `ui/exam-result-view.tsx` (+ test), i18n

- [ ] Test đỏ: Luyện tập có giờ vượt 12 s hiện "Vượt giờ 00:12"; trong giờ hiện "Trong thời gian"; Luyện tập không giờ và Phòng thi không hiện dòng này.
- [ ] Cài đặt; test qua; commit.

### Task 8: Kiểm chứng cuối và WBS

- [ ] `git fetch origin main && git merge origin/main`; `pnpm gate` (diff đụng `apps/web`, `supabase`, `powersync`, `docs/screens`).
- [ ] `pnpm verify:site --route /exams/$examId --final yes` và route làm bài theo sổ đăng ký (skill `ui`, `docs/runbooks/verify-screen.md`); ghi ảnh/đo vào báo cáo.
- [ ] Sổ lỗi cho mọi lỗi bắt được trong lúc làm; WBS 9.13 cập nhật trạng thái (PARTIAL nếu còn việc của chủ dự án: áp migration, deploy sync config).
- [ ] Push nhánh; báo cáo theo `AGENTS.md` mục "Kiểm chứng" (đã chạy gì, bỏ gì, e2e đang tắt).
