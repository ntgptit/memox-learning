# MemoX — WBS chi tiết: Hệ sinh thái Luyện thi 100x (`Exam Mastery OS`)

Kế hoạch phân rã công việc (Work Breakdown Structure) để phát triển module Luyện thi phía client (`apps/web/src/features/exams` + các điểm nối sang `srs`, `cards`, `ebooks`, `stories`, `classes`, `supabase`, `powersync`) từ công cụ thi thử chuẩn mực thành **Hệ điều hành tăng điểm thi khép kín (Closed-Loop Exam Mastery OS)**.

- **Nền tảng hiện tại (đã hợp nhất `main` tại PR #881):** làm bài & chấm offline qua PowerSync SQLite, đồng bộ 2 chiều, lưu vị trí câu & audio dang dở trên DB/PowerSync, phòng thi TOPIK I/II (Nghe & Đọc, `mcq` & `fill`), luyện tập/thi thử cả đề hoặc từng phần, bài giao lớp, ghi chú & đánh dấu câu.
- **Trạng thái:** ⬜ chưa làm · 🔶 đang làm · ✅ xong (đã qua Codex review + cổng kiểm) · ⛔ chờ chủ dự án chốt.
- **Ưu tiên:** `P0` đường găng & trải nghiệm cốt lõi · `P1` vòng lặp khép kín Exam ↔ SRS · `P2` trí tuệ thích ứng & Writing Studio · `P3` hiệu ứng mạng lưới & đa chứng chỉ.
- **Cỡ tương đối:** `S` (≤ ½ ngày) · `M` (1–2 ngày) · `L` (3–5 ngày).

---

## 1. Mô hình vận hành Đội Multi-Agent & Nguyên tắc Trải nghiệm

### 1.1 Phân vai cố định trên mọi Work Package (WP)

| Vai trò | Agent / Model | Trách nhiệm chính | Phạm vi file sở hữu |
|---|---|---|---|
| **Leader (Coordinator & Integrator)** | **Antigravity (phiên điều phối)** | Chia nhánh/worktree, chốt hợp đồng API/Type giữa BE–UI, đăng ký `docs/screens/*.yaml` trước khi code, điều phối worker qua Orca, xử lý conflict, chạy `pnpm gate` / `pnpm test:db`, quản lý PR & merge vào `main` | `docs/plans/`, `docs/screens/*.yaml`, tích hợp nhánh & PR |
| **Backend & Kiến trúc** | **Claude Code (Opus)** (`--agent claude`) | Thiết kế kiến trúc dữ liệu, migration SQL, RLS, routine `fc_exams_*`, `powersync/sync-config.yaml` & `schema-exams.ts`, Edge Functions (AI Tutor, Writing Rubric, Arena), tầng `domain/` & `data/` thuần TS, SQLite queries & unit/SQL tests | `supabase/`, `powersync/`, `apps/web/src/infrastructure/`, `features/exams/{domain,data,hooks}` |
| **UI, Animation & Data-Viz** | **Gemini Neon** (`--agent antigravity`) | Thiết kế & dựng UI hiện đại bằng `components/ui` (shadcn/Base UI) + Tailwind token theo `DESIGN.md`, animation mượt bằng `Motion` (`prefers-reduced-motion`), biểu đồ & trực quan hoá dữ liệu dễ hiểu, responsive 360–1440 px sáng/tối, kiểm màn `verify:screen`/`verify:site` | `apps/web/src/features/exams/{ui,screens}`, `shared/ui/`, `l10n/messages/` |
| **Adversarial Reviewer** | **Codex** (`--agent codex`) | Review đối kháng độc lập (read-only) từng WP trước khi merge: bảo mật RLS, race condition, PowerSync view SQLite, hiệu năng, UX thực tế, độ tuân thủ `DESIGN.md` & `AGENTS.md` | Chỉ đọc diff/code, trả verdict `MERGE_READY` hoặc `NEEDS_FIX` |

### 1.2 Quy chuẩn trải nghiệm bắt buộc (UX, Animation & Data Visualization)

Mọi WP có giao diện đều phải đạt **4 trụ cột trải nghiệm** song song với luật `DESIGN.md`:

1. **Thân thiện & Không làm choáng người dùng (Human-First Ergonomics):**
   - Mỗi màn chỉ có **1 việc chính rõ ràng** và ngôn ngữ đời thường, dễ hiểu (tránh thuật ngữ kỹ thuật như "IRT", "percentile", "delta ms" — đổi thành *"Bạn cao hơn 88% thí sinh tuần này"*, *"Câu này tốn 1 phút 45 giây và bị sai — nên ôn dạng này trước"*).
   - Progressive disclosure: hiện insight quan trọng nhất trước, chi tiết kỹ thuật mở khi người dùng chạm vào.
   - Mọi hành động đều có phản hồi tức thì, hỗ trợ hoàn tác/xác nhận rõ ràng (`ConfirmDialog`), không để người học rơi vào ngõ cụt khi mất mạng.
2. **UI hiện đại, ấm áp, đúng ngôn ngữ MemoX M32 Atelier:**
   - Dùng hệ bề mặt 3 tầng (`--surface-tint`, `--surface-raised`, `--surface-paper`), dải đầu Obsidian `bg-stage-exam` ở hub/kết quả/dashboard, giữ phòng thi Tập trung sạch, tĩnh, không gây xao nhãng.
   - 100% điều khiển từ `components/ui` (shadcn/Base UI) + token CSS; không mô-típ hoa (ADR-0007); đạt tương phản WCAG AA cả Sáng & Tối, vùng chạm ≥ 44 px trên mobile.
3. **Animation mượt mà, có ý nghĩa (Friendly Motion):**
   - Dùng `Motion` với spring tự nhiên (`stiffness`/`damping` dịu, không giật cứng) cho: chọn đáp án, gạch bỏ phương án nhiễu, mở lời giải/transcript, chuyển câu, thanh tiến độ, bung thẻ kết quả & thước đo cấp độ.
   - Luôn tôn trọng `prefers-reduced-motion` (tắt dịch chuyển 3D/spring, chuyển sang đổi trạng thái tức thì hoặc fade nhẹ). Không làm chậm thao tác bàn phím/chạm của người học làm bài tốc độ cao.
4. **Trực quan hoá dữ liệu dễ đọc trong 3 giây (Intuitive Data-Viz):**
   - Không đổ tường chữ số khô khan. Dùng biểu đồ tương tác thân thiện (Recharts / SVG theo token semantic):
     - **Bản đồ nhịp độ thời gian (Time-Pacing Visual):** trực quan hoá câu *Nhanh & Đúng*, *Chậm & Đúng*, *Nhanh & Sai (đoán vội)*, *Chậm & Sai (bẫy thời gian)* — chạm điểm mở đúng câu xem lại.
     - **Thước đo cấp độ động (Animated Level Ruler):** nhìn ngay vị trí điểm hiện tại, khoảng cách tới cấp tiếp theo và thanh kéo "nếu đúng thêm 4 câu dạng X".
     - **Bản đồ sức mạnh theo Dạng bài (Skill & Template Bars/Radar):** tô màu phân tầng trực quan *Vững / Cần luyện / Điểm yếu ưu tiên* kèm nút **"Luyện ngay 5 phút"**.

### 1.3 Definition of Done (DoD) chung cho mọi WP
- Đăng ký trước vào `docs/screens/*.yaml` nếu thêm/sửa màn, state hoặc hành động.
- Không comment trong `apps/web/src` (`SC49`), mọi chuỗi hiển thị qua `useT()` đủ `vi` + `en` + `ko`.
- Không `ON CONFLICT` trong SQLite PowerSync view; không đọc ngoài `transaction` bên trong `writeTransaction`.
- Đủ unit test (Vitest) + SQL test (`pnpm test:db` với migration/RPC) + `verify:screen` (360/1440 px × Sáng/Tối) với màn mới.
- **Cổng merge:** Codex trả `MERGE_READY` + `pnpm gate` PASS trước khi Leader merge vào `main` và theo dõi Vercel `READY` *(e2e đang tắt)*.

---

## 2. Đường găng & Phối hợp song song giữa các Agent

```text
PHASE 1 — Best-in-Class Exam Room (Tuần 1–4, P0):
  ┌─ P1-01 (Offline Media Cache: BE/Arch) ──────────► P1-02 (Audio Pro Player: UI+Motion) ──┐
  ├─ P1-03 (Strike-through + Highlight + State) ────► P1-04 (Focus Room Polish & Gestures) ─┼─► P1-07 (Codex Audit & Merge Phase 1)
  └─ P1-05 (Wrong-Only Drill & Time-Pacing Engine) ─► P1-06 (Visual Result & Report Issue) ─┘

PHASE 2 — Closed-Loop Exam ↔ SRS ↔ Micro-Sprint (Tháng 2–3, P1):
  ┌─ P2-01 (Tap-to-Card Vocab Bridge: BE) ──────────► P2-02 (Inline Lookup & Save-to-SRS UI) ─┐
  ├─ P2-03 (Mistake Vault SRS Engine: DB+PowerSync) ► P2-04 (Mistake Vault & SRS Review UI) ──┼─► P2-07 (Codex Audit & Merge Phase 2)
  └─ P2-05 (Micro-Sprint 5m & Target Engine: BE) ───► P2-06 (Countdown, Readiness & Sprint UI)┘

PHASE 3 — Adaptive Coach, Listening Intensive & Writing Studio (Tháng 4–6, P2):
  ┌─ P3-01 (Adaptive Placement & Skill Graph: BE) ──► P3-02 (Skill Map & Daily Study Path UI) ─┐
  ├─ P3-03 (Distractor AI Tutor Edge Fn: BE) ───────► P3-04 (AI Coach Drawer & Chat UI) ───────┼─► P3-07 (Codex Audit & Merge Phase 3)
  ├─ P3-05 (Writing Studio DB + Rubric AI: BE) ─────► P3-06 (원고지 Editor & Band Feedback UI) ─┤
  └─ P3-08 (Listening Dictation & Shadowing: BE+UI) ───────────────────────────────────────────┘

PHASE 4 — Mock Arena, Class Autopilot & Multi-Exam OS (Tháng 6–12, P3):
  ┌─ P4-01 (Live Mock Arena & Percentile: BE) ──────► P4-02 (Arena Lobby, Live Room & Cert UI) ┐
  ├─ P4-03 (Class Weak-Spot Heatmap & Assign: BE) ──► P4-04 (Teacher Heatmap & 1-Click Drill) ─┼─► P4-06 (Final Audit & Multi-Exam Launch)
  └─ P4-05 (Multi-Exam Templates: EPS/JLPT/HSK/IELTS on Blueprint Engine) ─────────────────────┘
```

**Nhịp phối hợp chuẩn trong từng đợt (Wave):**
1. **Leader** tách 2–3 WP độc lập, chốt TS interface + SQL contract ngắn gọn trong brief.
2. **Claude Code (Opus)** dựng nhánh BE/DB/Domain/Store + unit/SQL tests trước (hoặc chạy song song với mock contract cho UI).
3. **Gemini Neon** dựng UI/Motion/Data-Viz bám contract, kiểm tra 360/1440 px sáng/tối bằng `verify:screen`.
4. **Codex** chạy review đối kháng read-only trên diff tích hợp → nếu `NEEDS_FIX`, giao đúng owner (BE → Claude, UI → Gemini) vá cho đến khi `MERGE_READY`.
5. **Leader** chạy `pnpm gate` (+ `supabase db push` nếu có migration), tạo PR, merge vào `main` và xác nhận Vercel `READY`.

---

## 3. Các quyết định cần chủ dự án chốt sớm (Không chặn Phase 1)

| # | Quyết định | Chặn WP | Phương án khuyến nghị |
|---|---|---|---|
| C1 | **Giới hạn dung lượng bộ nhớ offline Media (audio/ảnh)** trên thiết bị mobile/web | `P1-01` | **Đã chốt (2026-12-16):** Soft confirmation ở ngưỡng 500 MB (hỏi xác nhận "Vẫn tải tiếp" / "Xoá bớt đề cũ", không khoá cứng); chỉ dừng thật khi hết bộ nhớ thiết bị (`QuotaExceededError` / `storage.estimate()`). |
| C2 | **Chính sách mở khoá tính năng AI (Tutor + Writing Studio):** Free có lượt thử hay dùng Coin/Premium? | `P3-03`, `P3-05` | Free 3 lượt giải thích AI + 1 bài Writing chấm thử/tuần; không giới hạn cho gói Premium hoặc trừ Coin từ `features/wallet`. |
| C3 | **Lộ trình ưu tiên kỳ thi thứ 2 sau TOPIK** | `P4-05` | EPS-TOPIK (cùng hệ tiếng Hàn, tái dùng 100% từ vựng/font/audio) → JLPT → HSK/IELTS. |
| C4 | **Quyền xem bảng xếp hạng Mock Arena** | `P4-01` | Ẩn danh mặc định (chỉ hiện phân vị % cá nhân + tên hiển thị tuỳ chọn nếu bật công khai). |

---

## 4. Phân rã Work Packages chi tiết

### PHASE 1 — Best-in-Class Exam Room (`WBS-EXM-P1`, Tuần 1–4, Priority `P0`)
*Mục tiêu: Trải nghiệm làm bài mượt, thân thiện, offline thật 100%, giúp người học làm xong thấy ngay chỗ yếu và sửa được ngay.*

| ID | Tên Work Package | Owner | Phụ thuộc | Cỡ | Mô tả kỹ thuật & Trải nghiệm (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-EXM-P1-01` | **Offline Media Cache Engine (Audio & Ảnh thật trên máy)** | Claude (BE/Arch) | — | M | Xây `exam-media-cache.ts` (Cache Storage / OPFS cho Web/PWA + Capacitor Filesystem adapter) gắn với `use-exam-download.ts`: khi bấm tải đề, tải và kiểm toàn vẹn cả audio & ảnh của `versionId`, có tiến độ byte thực, fallback mượt khi hết quota lưu trữ, tự dọn khi gỡ tải đề. Unit tests đầy đủ. | ✅ |
| `WBS-EXM-P1-02` | **Audio Pro Player & Download UX** | Gemini (UI/Motion) | `P1-01` | M | Nâng cấp [exam-audio.tsx](file:///D:/Work/20261212/study-bloom/apps/web/src/features/exams/ui/exam-audio.tsx): thanh tua tương tác (interactive slider/scrubber có vùng chạm 44 px), nút `-5s` / `+5s`, vòng lặp `A–B repeat` (chế độ Luyện tập & Xem lại), pill tốc độ mượt, trạng thái "Đã tải sẵn audio offline" rõ ràng; tôn trọng chế độ Strict Mock (khoá tua/tốc độ). Animation phản hồi mượt, qua `verify:screen`. | ✅ |
| `WBS-EXM-P1-03` | **Công cụ phòng đọc (Strike-through, Highlight) & Strict Mock State** | Claude (BE/Arch) | — | M | Mở rộng state cục bộ của lượt làm (`exam_attempt_annotations` hoặc JSON cục bộ + PowerSync sync nhẹ) để lưu: phương án bị gạch bỏ theo câu (`eliminatedOptions`), đoạn bôi sáng (`highlights`) trên passage, và cờ `strictMock` (nghe giới hạn đúng số lần thi thật). Không ảnh hưởng dữ liệu chấm điểm. | ✅ |
| `WBS-EXM-P1-04` | **Phòng thi thân thiện, Animation & Cử chỉ Mobile** | Gemini (UI/Motion) | `P1-03` | M | Dựng UX gạch bỏ phương án (nút gạch nhỏ / nhấn giữ với hiệu ứng mờ nhẹ), highlight đoạn đọc bằng 2 màu dịu (đạt AA sáng/tối), mini-strip tiến độ & lọc nhanh (*Chưa làm* / *Đánh dấu*) trong Palette, vuốt chuyển câu mobile, chuyển động `Motion` mượt giữa các câu & khi bấm Kiểm tra (tôn trọng `prefers-reduced-motion`). | ✅ |
| `WBS-EXM-P1-05` | **Wrong-Only Drill Engine, Time-Pacing Analytics & Question Reports** | Claude (BE/Arch) | — | M | 1) Tạo cơ chế sinh phiên **"Luyện lại chỉ câu sai / câu đánh dấu"** từ bất kỳ `attemptId` đã nộp (lưu cục bộ, không làm bẩn lịch sử điểm thi thử gốc). 2) Hàm thuần `analyzeTimePacing()` trong `domain/result-summary.ts` phân loại 4 nhóm tốc độ (Nhanh-Đúng, Chậm-Đúng, Vội-Sai, Bẫy thời gian Chậm-Sai). 3) Migration + RPC `fc_exams_report_question_issue` cho nút báo lỗi câu hỏi. | ✅ |
| `WBS-EXM-P1-06` | **Màn Kết quả trực quan 2.0 & Dialog Báo lỗi thân thiện** | Gemini (UI/Motion) | `P1-05` | M | Nâng cấp [exam-result-view.tsx](file:///D:/Work/20261212/study-bloom/apps/web/src/features/exams/ui/exam-result-view.tsx): thước đo cấp độ có animation mượt, biểu đồ **Nhịp độ thời gian** trực quan 4 vùng màu semantic (chạm vào câu "bẫy thời gian" mở thẳng màn Xem lại đúng câu đó), thẻ hành động nổi **"Làm lại N câu sai ngay"** + hộp thoại báo lỗi câu hỏi gọn trong phòng thi/xem lại. | ✅ |
| `WBS-EXM-P1-07` | **Review đối kháng Phase 1 & Tích hợp phát hành** | Codex + Leader | `P1-01..06` | S | Codex audit toàn bộ diff Phase 1 (offline quota, audio scrub, highlight XSS/range safety, SQLite/PowerSync, UX 360/1440 px) → vá dứt điểm → `pnpm gate` + `pnpm test:db` + `supabase db push` + merge `main`. | ✅ |

---

### PHASE 2 — Closed-Loop Exam ↔ SRS ↔ Micro-Sprint (`WBS-EXM-P2`, Tháng 2–3, Priority `P1`)
*Mục tiêu: Kết nối độc quyền Exam với SRS 9 hộp; biến mỗi câu sai thành tiến bộ có thể đo được và tăng thói quen luyện 5 phút/ngày.*

| ID | Tên Work Package | Owner | Phụ thuộc | Cỡ | Mô tả kỹ thuật & Trải nghiệm (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-EXM-P2-01` | **Cầu nối Exam ↔ SRS Vocabulary (`Tap-to-Card` Backend)** | Claude (BE/Arch) | `P1-07` | M | API/Local store cho phép chọn từ/cụm từ trong bài đọc/transcript của đề (chỉ ở màn Xem lại hoặc câu đã khoá) → tra nghĩa nhanh từ từ điển/bộ từ của đề (`exam_vocabulary_decks` + từ điển nội bộ) và lưu thành thẻ mới vào bộ thẻ SRS cá nhân (tự gắn câu ngữ cảnh trích từ đề + chống trùng thẻ). | ✅ |
| `WBS-EXM-P2-02` | **Popover Tra từ & Lưu thẻ SRS 1 chạm (UI/Motion)** | Gemini (UI/Motion) | `P2-01` | M | Ở [exam-review-view.tsx](file:///D:/Work/20261212/study-bloom/apps/web/src/features/exams/ui/exam-review-view.tsx) và lời giải Luyện tập: chạm/bôi đen từ tiếng Hàn → bật Popover mềm hiện nghĩa, phát âm TTS và nút **"+ Lưu vào SRS"** (có animation bay nhẹ xác nhận "Đã thêm vào bộ ôn tập", không cắt mạch đọc). | ✅ |
| `WBS-EXM-P2-03` | **Mistake Vault — Ngân hàng câu sai chạy SRS (DB + PowerSync)** | Claude (BE/Arch) | `P1-07` | L | Bảng `exam_mistake_vault` (migration + RLS + PowerSync stream `user_exams`): tự động ghi nhận câu sai/đánh dấu từ các lượt đã nộp, tính lịch ôn giãn cách (hộp 1 → 3 → 7 → 14 ngày; làm đúng lại tăng hộp, sai về hộp 1), cung cấp truy vấn `listDueMistakes`, `recordMistakeReview`, thống kê số câu đã "khắc phục". | ✅ *(chủ dự án triển khai `sync-config.yaml` lên PowerSync Cloud)* |
| `WBS-EXM-P2-04` | **Giao diện Sổ lỗi thông minh (`Mistake Vault UI`)** | Gemini (UI/Motion) | `P2-03` | M | Màn `/exams/mistakes` (đăng ký `docs/screens/*.yaml`): hiện trực quan số câu đến hạn hôm nay, thanh tiến độ "Đã gỡ lỗi X/Y câu", phân loại theo kỹ năng/dạng câu, và luồng ôn nhanh dạng thẻ/câu hỏi gọn mượt — làm đúng câu sai có hiệu ứng "Đã làm chủ" đầy khích lệ. | ✅ |
| `WBS-EXM-P2-05` | **Micro-Sprint 5 phút theo Dạng bài & Target Readiness Engine** | Claude (BE/Arch) | `P2-03` | L | 1) Động cơ rút 5–10 câu cùng `template` / `question_tags` từ các đề đã xuất bản (ưu tiên dạng câu người học đang yếu nhất) để tạo phiên Micro-Sprint nhanh. 2) Lưu mục tiêu cá nhân (`exam_targets`: format, cấp mục tiêu, ngày thi) + tính `ReadinessScore` và *"Top 2 dạng bài giúp tăng điểm nhanh nhất"*. | ✅ *(2026-12-18: readiness lấy 3 lượt thi thử cả đề gần nhất cùng thang, ngưỡng từ `exam_scoring_bands`, top 2 dạng bài nối dữ liệu thật — trước đó Hub dùng điểm cao nhất, ngưỡng tuyến tính và không có dạng bài; [kế hoạch sửa](2026-12-18-exam-readiness-fix-plan.md))* |
| `WBS-EXM-P2-06` | **Exam Hub 2.0: Countdown, Readiness Visual & Micro-Sprint UI** | Gemini (UI/Motion) | `P2-05` | L | Nâng cấp `/exams`: khối **Mục tiêu & Đếm ngược ngày thi** gọn đẹp trong dải `bg-stage-exam` (đảm bảo fold budget 360×640 ≥ 48 px), thẻ gợi ý **"Luyện nhanh 5 phút"** theo đúng lỗ hổng hiện tại, biểu đồ cột/thanh ngang sức mạnh từng dạng bài có lời khuyên tiếng Việt tự nhiên. | ✅ *(2026-12-18: ngày thi đã qua có trạng thái riêng, đếm theo ngày địa phương; dialog chọn kỳ thi; [kế hoạch sửa](2026-12-18-exam-readiness-fix-plan.md))* |
| `WBS-EXM-P2-07` | **Review đối kháng Phase 2 & Tích hợp phát hành** | Codex + Leader | `P2-01..06` | S | Codex audit toàn diện vòng lặp Exam ↔ SRS (quyền truy cập câu chưa mở đáp án, đồng bộ PowerSync `exam_mistake_vault`, hiệu năng truy vấn SQLite) → vá → `pnpm gate` + `pnpm test:db` + merge `main`. | ✅ |

---

### PHASE 3 — Adaptive Coach, Listening Intensive & Writing Studio (`WBS-EXM-P3`, Tháng 4–6, Priority `P2`)
*Mục tiêu: Tạo bước nhảy chất lượng giảng dạy bằng dữ liệu thích ứng, luyện nghe sâu và phòng luyện viết TOPIK II — động lực trả phí cốt lõi.*

| ID | Tên Work Package | Owner | Phụ thuộc | Cỡ | Mô tả kỹ thuật & Trải nghiệm (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-EXM-P3-01` | **Adaptive Placement 10 phút & Skill Graph Engine** | Claude (BE/Arch) | `P2-07` | L | Thuật toán thích ứng gọn (Elo/IRT nhẹ trên độ khó câu hỏi & dạng bài) chọn 12–15 câu trong 10 phút để ước lượng cấp độ ban đầu, xây `user_exam_skill_graph` và sinh kế hoạch luyện hàng ngày kết hợp **Micro-Sprint + Deck SRS + Ebook/Stories** đúng trình độ. | ✅ |
| `WBS-EXM-P3-02` | **Trải nghiệm Test đầu vào & Bản đồ năng lực (Skill Radar UI)** | Gemini (UI/Motion) | `P3-01` | M | Luồng onboarding test nhanh thân thiện (không gây áp lực), màn kết quả vẽ **Skill Radar / Thanh năng lực đa chiều** cực kỳ trực quan + thẻ *"Lộ trình 7 ngày tới của bạn"* nối thẳng sang SRS, Stories và Ebooks. | ✅ |
| `WBS-EXM-P3-03` | **Distractor-Aware AI Exam Coach (Edge Function + Quota)** | Claude (BE/Arch) | `P2-07`, C2 | L | Edge Function `exam-coach`: nhận `(question_ref, learner_answer, right_answer, explanation, transcript)` đã kiểm quyền (chỉ câu đã khoá/đã nộp), sinh giải thích có cấu trúc: *(1) Vì sao đáp án bạn chọn là bẫy*, *(2) Dấu hiệu nhận biết trong đề*, *(3) 2–3 từ/ngữ pháp cốt lõi có thể bấm lưu SRS*. Kèm cache theo `(version_id, question_ref, learner_answer)` để tiết kiệm 80%+ chi phí token & kiểm hạn mức Free/Coin/Premium. | ✅ *(chủ dự án deploy Edge Function `exam-coach` & secrets `ANTHROPIC_API_KEY`, `EXAM_COACH_ALLOWED_ORIGINS`)* |
| `WBS-EXM-P3-04` | **AI Coach Drawer & Phân tích bẫy trực quan (UI/Motion)** | Gemini (UI/Motion) | `P3-03` | M | Trong màn Xem lại & Luyện tập sau khi kiểm tra: nút **"Giải thích vì sao mình sai"** mở panel/sheet mượt hiển thị từng khối phân tích trực quan (bẫy đã mắc, từ khoá đánh dấu trên đoạn văn, nút lưu từ vựng SRS ngay trong lời giải). | ✅ |
| `WBS-EXM-P3-05` | **TOPIK II Writing Studio Engine (DB + AI Rubric + Teacher Override)** | Claude (BE/Arch) | `P2-07`, C2 | L | Schema mở rộng `exam_writing_submissions` (câu 51–54), hỗ trợ cả luyện cá nhân và bài giao lớp; Edge Function chấm theo **Rubric 4 tiêu chí chuẩn TOPIK** (đáp ứng yêu cầu đề, mạch lạc cấu trúc, từ vựng/ngữ pháp học thuật, chính tả/ngắt chữ), trả diff chỉnh sửa từng câu + bản nâng cấp Band + cho phép giáo viên (`classes`) chấm đè & nhận xét trực tiếp. | ✅ |
| `WBS-EXM-P3-06` | **Trình soạn giấy ô vuông `원고지` & Báo cáo chấm Viết (UI/Motion)** | Gemini (UI/Motion) | `P3-05` | L | Trình viết thân thiện hỗ trợ chuyển đổi giữa gõ văn bản mượt và xem/gõ trên lưới ô vuông `원고지` (tự đếm ký tự 200–300 / 600–700 chữ chuẩn quy tắc TOPIK, thanh chỉ báo vùng điểm tối ưu); màn kết quả chấm trực quan hoá điểm 4 tiêu chí, gạch đỏ/xanh diff sửa lỗi dễ hiểu và tab so sánh bản viết của mình vs bản Band 5–6. | ✅ |
| `WBS-EXM-P3-07` | **Listening Intensive Mode (Dictation & Shadowing)** | Claude + Gemini | `P1-02`, `P2-07` | M | Tái sử dụng audio + transcript đề thi đã có: Claude làm tách câu/che từ khoá & chấm chính tả; Gemini làm giao diện **Nghe điền từ bị che** & **Shadowing theo từng câu** (lặp câu hiện tại, bật/tắt phụ đề tiếng Hàn/Việt, hiện tiến độ nghe hiểu). | ✅ |
| `WBS-EXM-P3-08` | **Review đối kháng Phase 3 & Tích hợp phát hành** | Codex + Leader | `P3-01..07` | S | Codex audit bảo mật AI Edge Functions (prompt injection, rate limit, không lộ đáp án chưa khoá, quota billing), hiệu năng `원고지` trên mobile → vá → `pnpm gate` + `pnpm test:db` + merge `main`. | ✅ |

---

### PHASE 4 — National Mock Arena, Class Autopilot & Multi-Exam OS (`WBS-EXM-P4`, Tháng 6–12, Priority `P3`)
*Mục tiêu: Tạo hiệu ứng mạng lưới (B2C viral + B2B2C trung tâm/lớp học) và nhân bản sang nhiều kỳ thi ngoại ngữ trên cùng Blueprint Engine.*

| ID | Tên Work Package | Owner | Phụ thuộc | Cỡ | Mô tả kỹ thuật & Trải nghiệm (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-EXM-P4-01` | **Live Mock Arena & Percentile Analytics Engine** | Claude (BE/Arch) | `P3-08`, C4 | L | Bảng `exam_arena_events`, `exam_arena_entries`, RPC đăng ký/mở cửa đúng khung giờ server, tính phân vị (Percentile) thật và tỉ lệ đúng toàn cộng đồng của từng câu hỏi sau khi đóng ca thi (chống gian lận, không lộ đề trước giờ G). | ✅ *(bảo mật trước giờ G áp dụng cho phiên bản đề chưa xuất bản công khai)* |
| `WBS-EXM-P4-02` | **Arena Lobby, Phân vị trực quan & Thẻ chứng nhận chia sẻ (UI)** | Gemini (UI/Motion) | `P4-01` | M | Màn `/exams/arena`: thẻ đếm ngược kỳ thi tuần/tháng ấn tượng, phòng chờ chuẩn giờ, biểu đồ phân bố điểm cộng đồng đánh dấu vị trí *"Bạn đang ở đây (Top 12%)"*, và thẻ kết quả dự kiến đẹp mắt để chia sẻ (PNG/SVG sạch, chuẩn nhận diện MemoX). | ✅ |
| `WBS-EXM-P4-03` | **Class Weak-Spot Autopilot (Backend cho Giáo viên & Trung tâm)** | Claude (BE/Arch) | `P2-05`, `P3-05` | M | RPC tổng hợp Heatmap điểm yếu theo từng dạng câu (`template` / `question_tags`) của toàn lớp trong `features/classes`, cùng hành động **1 chạm tạo bài giao Micro-Sprint + gán bộ thẻ SRS** cá nhân hoá theo lỗ hổng của lớp/từng học viên. | ✅ |
| `WBS-EXM-P4-04` | **Class Heatmap Dashboard & 1-Click Remediation UI** | Gemini (UI/Motion) | `P4-03` | M | Tích hợp vào màn lớp của giáo viên (`/teach/classes/$classId`): bản đồ nhiệt trực quan câu nào cả lớp sai nhiều nhất, danh sách học viên cần hỗ trợ và nút **"Giao bài vá lỗ hổng"** gửi ngay thông báo & bài tập cho học viên. | ✅ |
| `WBS-EXM-P4-05` | **Multi-Exam Blueprint Expansion (EPS-TOPIK / JLPT / HSK / IELTS)** | Claude + Gemini | `P3-08`, C3 | L | Kiểm chứng & mở rộng Blueprint + Scoring Scales + kiểu hiển thị chữ (Furigana cho tiếng Nhật, Pinyin tuỳ bật/tắt cho tiếng Trung) trên đúng engine hiện tại — không viết cứng logic theo kỳ thi. | ✅ |
| `WBS-EXM-P4-06` | **Audit tổng thể Phase 4 & Phát hành v2.0** | Codex + Leader | `P4-01..05` | S | Codex audit toàn hệ thống (scale/load Arena, RLS giữa các tổ chức/trung tâm, cross-exam isolation) → `pnpm gate --all` + `verify:site` → merge `main`. | ✅ *(Claude R3B + Codex R5A đều `MERGE_READY`)* |

---

## 5. Điểm khởi chạy khuyến nghị (Wave 1 ngay lập tức)

Để thấy kết quả rõ rệt trong thời gian ngắn nhất mà vẫn khai thác song song trọn bộ 4 agent:

- **Wave 1A (Claude Code Opus — Backend/Architecture):** `WBS-EXM-P1-01` (Offline Media Cache) + `WBS-EXM-P1-03` (Strike-through/Highlight/Strict Mock state) + `WBS-EXM-P1-05` (Wrong-Only Drill + Time-Pacing Analytics + Question Report RPC).
- **Wave 1B (Gemini Neon — UI/Motion/Data-Viz):** Ngay khi Leader chốt contract TS từ Wave 1A, chạy song song `WBS-EXM-P1-02` (Audio Pro Player), `WBS-EXM-P1-04` (Phòng thi tương tác mượt), `WBS-EXM-P1-06` (Kết quả trực quan 2.0 & Time-Pacing chart).
- **Wave 1C (Codex — Adversarial Review):** Chạy review đối kháng toàn bộ Phase 1 (`WBS-EXM-P1-07`) → sửa dứt điểm → Leader chạy `pnpm gate` + áp migration + merge `main`.
