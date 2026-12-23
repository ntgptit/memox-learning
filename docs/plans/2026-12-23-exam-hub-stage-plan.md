# Màn Luyện thi: một khối tối chứa việc chính — kế hoạch triển khai

> **For agentic workers:** chạy bằng superpowers:executing-plans trong phiên (CLAUDE.md: không mở subagent khi chủ dự án chưa xác nhận). Bước dùng checkbox `- [ ]`.

**Goal:** `/exams` mở ra là thấy ngay một việc và một nút chính trong khối tối; hai loại đề là hai thẻ màu có tờ giấy nằm trọn bên trong; phần còn lại phẳng.

**Architecture:** Hàm thuần `hubStageOf` (cạnh model của màn) chọn việc cho khối tối từ dữ liệu `readHub` đang đọc sẵn, không thêm truy vấn. View bỏ `StagePageShell`, ghép năm khối riêng trong `features/exams/ui`: khối tối, lối tắt, thẻ loại đề, mục tiêu, danh sách. Vật thể dùng chung chỉ thêm đúng hai thứ: cỡ `stage` của `ExamPaper` và nét chữ MX của logo.

**Tech Stack:** React 19, TanStack Router, Tailwind v4 theo token, shadcn trên Base UI, Vitest, Playwright Node (`verify:screen`, `verify:site`, bộ SP).

**Spec:** [`2026-12-23-exam-hub-stage-design.md`](2026-12-23-exam-hub-stage-design.md)

## Global Constraints

- Không đổi dữ liệu, API, migration, luật hết giờ, thứ tự bài dở; không thêm truy vấn.
- Không comment trong `apps/web/src` (ADR 0010); không giá trị tuỳ ý `[...]`, màu trần, `dark:` cho màu; bố cục riêng thì thêm `@utility` ở `shared/styles/behaviour.css`.
- Chuỗi hiển thị qua `useT()`, đủ `vi`, `en`, `ko`; mô tả tiếng Hàn dùng 합니다체, nhãn dùng thể danh từ.
- Không viết số câu, thời lượng, điểm hay cấp vào code hoặc chuỗi (`features/exams/AGENTS.md`); không bịa câu hỏi trên tờ đề.
- Một nút đặc màu mỗi khung nhìn; link chính mang `data-primary-action`; khối tối mang `data-part="band"`; gốc màn giữ `data-launch-state`.
- Hình nằm trọn trong khung: khoảng hở trên và dưới lệch tối đa 4 px, mép phải bằng lề của chữ.
- Điện thoại tối đa 4 cỡ chữ, vùng chạm từ 44 px, đáy khối tối cách thanh tab từ 48 px ở 360 × 640; chữ từ 4,5 : 1.
- `DESIGN.md` tối đa 120 dòng. E2E đang tắt: chỉ sửa bộ chọn của spec đã lỗi thời theo màn mới, không chạy.

## Review Focus

1. Tên đề dài hoặc tiếng Hàn → tối đa hai dòng, không chạm tờ đề, nút không bị đẩy khỏi màn đầu. Test ở Task 4, đo ở Task 9.
2. Bài dở đã hết giờ, hoặc số câu đã trả lời lớn hơn tổng → "Còn 0 phút", thanh dừng ở 100%, không số âm. Test ở Task 3 và Task 4.
3. Loại đề dùng gần nhất chỉ có đề luyện tập, hoặc không còn đề trên máy → vẫn mời được một đề, không để khối tối trống. Test ở Task 3.
4. Loại đề thiếu dải cấp hoặc chưa có phần thi nào → thẻ không có dấu chấm thừa hay dòng trống. Test ở Task 5.
5. Đang xem trang thì đồng bộ về bài hoặc đề mới → khối tối đổi theo, thứ tự hai thẻ giữ nguyên tới lần mở sau (TPK-CLI-65). Test ở Task 8.

---

### Task 1: luật, sổ màn và DESIGN.md

**Files:** Modify `docs/product/features/topik-exam-client.md`, `docs/screens/{screens,actions,screen-states,route-samples}.yaml`, `DESIGN.md`; sinh lại `docs/_generated/screen-registry.md`, `docs/_generated/qa/`.

**Produces:** luật `TPK-CLI-66`; `ACT-C-EXAM-HUB-TAKE` (mở đề được mời, chính), `ACT-C-EXAM-HUB-RESUME` lên chính, `ACT-C-EXAM-HUB-FORMAT` xuống phụ; `ST-C-EXAM-HUB-NEWEST` (không có bài dở, seed `exams:0`).

- [ ] Ghi `TPK-CLI-66`: khối đầu trang gốc mời đúng một việc; thứ tự chọn như spec. Sửa dòng "Trang gốc" ở §6.1: hành động chính là "Làm tiếp" hoặc "Làm đề này", phụ là chọn format và Lịch sử thi.
- [ ] Sửa sổ màn: `primary_action`, `impl` (thêm file mới), LOADED, FORMATS, IN-PROGRESS, thêm NEWEST và mẫu route của nó.
- [ ] `DESIGN.md`: bỏ `/exams` khỏi dòng M31, thêm dòng "Trang Luyện thi", ghi hai ngoại lệ, bỏ câu về `Tất cả` của Đang làm dở.
- [ ] `ui_inventory registry`, `registry --check`, `validate`, `routes --check`; `qa_artifacts report`, `validate` → 0 lỗi.
- [ ] Commit `docs(exams): register the exam hub with one main task in a dark block`.

### Task 2: cỡ `stage` của tờ đề và nét chữ MX

**Files:** Modify `apps/web/src/shared/ui/objects/exam-paper.tsx`, `apps/web/src/shared/ui/brand/logo.tsx`, `apps/web/src/shared/ui/index.ts`, `apps/web/src/app/dev/showcase-objects.tsx`; Test `objects/exam-paper.test.tsx`, `brand/logo.test.tsx`.

**Produces:** `ExamPaperSize` thêm `'stage'`; `LogoMonogram({ className }: { className?: string })` vẽ nét MX bằng `currentColor`, `aria-hidden`.

- [ ] Test `stage`: `data-size="stage"`; hộp giấy `h-31 w-23 md:h-52 md:w-41 @2xl:h-74 @2xl:w-59`; đúng một lớp sau, hai lớp xoay ngược chiều (`rotate-4`, `-rotate-5`) và lề dự phòng đối xứng (`px-*`, `py-*`, không `pl/pr/pt/pb`); nhãn phần thi chỉ có ở bản từ `md`; các cỡ cũ không đổi lớp (test cũ vẫn qua).
- [ ] FAIL → cài đặt → PASS: `pnpm --filter @memox/web exec vitest run src/shared/ui/objects src/shared/ui/brand`.
- [ ] Thêm mẫu "ExamPaper stage" vào `/dev`, trên nền `bg-stage`.
- [ ] Commit `feat(ui): exam paper that fits whole inside a dark block`.

### Task 3: chọn việc cho khối tối

**Files:** Modify `apps/web/src/features/exams/screens/exam-hub-model.ts`; Test `screens/exam-hub-model.test.ts`. Kiểu nằm ở `ui/exam-hub-stage.tsx` (Task 4 thêm phần vẽ).

**Produces:**
- `type ExamHubStageItem = { kind: 'resume'; attempt: OpenAttemptItem; others: number } | { kind: 'newest'; exam: ExamListItem }`
- `hubStageOf(open: readonly AttemptRow[], formats: readonly FormatExams[], now: number): ExamHubStageItem | null`; `formats` đã xếp loại dùng gần nhất lên đầu.

- [ ] Test: có 3 bài dở → bài đầu danh sách, `others` = 2; không có bài dở → đề thi kỳ lớn nhất chưa làm của format đầu, bỏ qua đề có `myAttempts > 0`; làm hết → đề kỳ lớn nhất; format đầu chỉ có đề luyện tập → đề luyện tập của chính format đó; format đầu không có đề → format kế tiếp; không có đề nào → `null`; bài dở quá hạn → `minutesLeft` 0.
- [ ] FAIL → cài đặt, dùng chung một hàm xếp kỳ với `buildHubGroups` → PASS.
- [ ] Commit `feat(exams): pick the one task the exam hub offers`.

### Task 4: khối tối và khung chờ

**Files:** Create `apps/web/src/features/exams/ui/exam-hub-stage.tsx`, `ui/exam-hub-stage.test.tsx`; Modify `l10n/messages/exams.ts`, `shared/styles/behaviour.css` (`grid-cols-fill-auto`: `minmax(0, 1fr) auto`), `scripts/quantity-catalogue.mjs` nếu Q1 đòi.

**Consumes:** `ExamHubStageItem`, `ExamPaper size="stage"`, `LogoMonogram`.
**Produces:** `ExamHubStage({ item }: { item: ExamHubStageItem })`, `ExamHubStageSkeleton()`.

- [ ] Test `resume`: nhãn "Đang làm dở"; `h2` là tên đề, `line-clamp-2`; link chính "Làm tiếp {tên}" tới `/exams/attempts/{id}` có `data-primary-action`; thanh tiến độ tên "Làm bài thi cả đề, đã trả lời 23 trên 70", giá trị 33; số lớn nằm trong `aria-hidden`; link "2 bài dở khác" tới `/exams/open`, không có khi `others` = 0; trả lời 80 trên 70 → 100%.
- [ ] Test `newest`: nhãn "Đề mới nhất"; "Bạn chưa làm đề này" hoặc "2 lượt, cao nhất 87/100"; người dùng trình đọc nghe đủ số câu và số phút; link "Làm đề này: {tên}" tới `/exams/{id}`; không có thanh tiến độ.
- [ ] Test khung chờ: cùng khối `bg-stage`, `role="status"`, `aria-busy`, không có link.
- [ ] FAIL → cài đặt → PASS.
- [ ] Commit `feat(exams): dark block that holds the main task of the exam hub`.

### Task 5: thẻ loại đề và hai tờ giấy

**Files:** Create `ui/exam-format-sheets.tsx`, `ui/exam-format-card.test.tsx`; Modify `ui/exam-format-card.tsx`, `scripts/check-ui.mjs` (`OBJECT_PILLARS`), `shared/styles/tokens-contrast.contract.test.ts`.

**Produces:** `AnswerSheet({ className })`, `WritingSheet({ className })` (SVG, `aria-hidden`, `data-object`); `ExamFormatCard({ format, part })` là `li`; `ExamFormatCardSkeleton()`.

- [ ] Test: cả thẻ là một link tới `/exams/formats/{id}` có tên, cấp, phần thi, số đề; mã `topik-ii` → nền `bg-accent` và giấy viết, mã khác → `bg-pillar-exam` và phiếu trả lời; thiếu cấp → không có dấu chấm đầu dòng; không có phần thi → không có dòng trống; giấy không nằm ngoài cây con của link và không mang lớp lề âm.
- [ ] Test hợp đồng màu: `muted-foreground` và `accent-foreground` trên `pillar-exam` và `accent`, sáng và tối, ≥ 4,5 : 1.
- [ ] FAIL → cài đặt → PASS, `node scripts/check-ui.mjs` sạch.
- [ ] Commit `feat(exams): tinted format cards with a sheet inside each`.

### Task 6: sáu lối tắt và bài ôn từ giáo viên

**Files:** `git mv` `ui/exam-hub-quick-cards.tsx` → `ui/exam-hub-shortcuts.tsx`; Create `ui/exam-hub-remediations.tsx`, `ui/exam-hub-shortcuts.test.tsx`; Modify `l10n/messages/exams.ts`.

**Produces:** `ExamHubShortcuts({ mistakeSummary, beside }: { mistakeSummary?: { dueCount: number; total: number }; beside: boolean })` (`beside` = đứng cạnh khối tối từ `lg`), `ExamHubRemediations({ items }: { items: readonly MyRemediation[] })`.

- [ ] Test: `nav` có tên, sáu link đúng địa chỉ; tên link gồm tên và mô tả ở mọi bề rộng; 12 câu đến hạn → số 12 trên ô (ẩn với trình đọc) và mô tả "12 câu đến hạn ôn hôm nay"; bài ôn trống → không vẽ gì; có bài → mỗi bài một hàng link tới `/exams/sprint` kèm tham số.
- [ ] FAIL → cài đặt → PASS.
- [ ] Commit `feat(exams): flat shortcuts and teacher drills on the exam hub`.

### Task 7: mục tiêu và độ sẵn sàng không còn mặt thẻ

**Files:** Modify `ui/exam-readiness-card.tsx` → `git mv` `ui/exam-readiness-block.tsx` cùng test; `l10n/messages/exams.ts`.

**Produces:** `ExamReadinessBlock` (props như cũ).

- [ ] Test: lời mời "Đặt mục tiêu và ngày thi" với nút "Đặt mục tiêu"; không phần tử nào mang `data-surface`; các test nội dung cũ giữ nguyên.
- [ ] FAIL → cài đặt → PASS.
- [ ] Commit `refactor(exams): readiness as a flat block`.

### Task 8: ghép màn

**Files:** Modify `ui/exam-hub-view.tsx`, `ui/exam-hub-view.test.tsx`, `screens/exam-hub-screen.tsx`, `screens/exam-hub-screen.test.tsx`, `ui/exam-list-row.tsx`, `ui/exam-blocks.tsx`, `l10n/messages/exams.ts` (xoá khoá thừa), `apps/web/e2e/exams.spec.ts`, `apps/web/e2e/visual-exams.spec.ts`.

**Consumes:** mọi khối ở trên. **Produces:** `ExamHubViewProps` bỏ `open`, `openTotal`, thêm `stage: ExamHubStageItem | null`; `ExamRowContent` xếp phần cuối theo bề rộng của chính hàng, không theo khung nhìn.

- [ ] Test: thứ tự đọc khối tối → lối tắt → loại đề → (bài ôn) → mục tiêu → danh sách → lịch sử; không có `[data-surface="raised"]` hay `[data-surface="tray"]`; đúng một `data-primary-action`; đang tải giữ khối tối; lỗi và rỗng không có `[data-part="band"]`; `assertScreenContracts` qua ở mọi trạng thái; đồng bộ về một bài dở mới khi đang xem → khối tối đổi, thứ tự thẻ giữ nguyên.
- [ ] FAIL → cài đặt → PASS; `node scripts/unused-messages.mjs` không còn khoá `exam.hub.*` thừa; typecheck, lint sạch.
- [ ] Commit `feat(exams): exam hub with one focal point`.

### Task 9: ảnh đích và kiểm chứng

**Files:** Modify `docs/process/ui-exemplars/client/tools/s_exams.py`, `screens/S23*.html`, `shots/S23*`, `docs/process/ui-exemplars/client/README.md` nếu cần.

- [ ] Dựng lại S23 (sáng, tối) từ bản vẽ đã duyệt, `data-part` trùng tên với màn thật; `pnpm test:sp` qua.
- [ ] So cùng pixel: `sp/run.mjs s23` ở 360 và 1440, sáng và tối; mỗi dòng lệch có lý do hoặc được sửa.
- [ ] Đo 16 tình huống × 6 bề rộng trên bản build: 0 lỗi. Đo độ nổi: hai thẻ dưới 50% khối tối.
- [ ] `pnpm verify:site --route /exams --final yes`; kiểm thêm route dùng chung `ExamRowContent` (`/exams/$examId`, lượt thử của admin).
- [ ] Merge `origin/main` mới nhất, `pnpm gate`.
- [ ] Commit, push nhánh, mở PR. Không merge.
