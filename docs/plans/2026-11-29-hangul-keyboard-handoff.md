# Bàn giao: bàn phím Hangul của bài Điền (và các việc đi kèm), 2026-11-29

Dành cho đồng đội làm tiếp. Nhánh làm việc: `ccr-91b96b0c-88mmar` (từ `astryx-main`; nhánh này **không có điểm chung với `main`**, nên PR đi vào `astryx-main`).
Người giao: chủ dự án. Mọi quyết định thiết kế đã chốt ở dưới; phần "Chưa xong" là việc còn lại.

## 1. Việc đã làm trên nhánh (chưa merge)

Các commit chưa vào `astryx-main` (xem `git log origin/astryx-main..HEAD`):

| Việc | Ghi chú |
|---|---|
| Lời nhắn lỗi thi thử và thư viện mẫu không nói "cần mạng" cho mọi lỗi | `ExamLoadError`, `curated-views`; mục sổ lỗi `2026-11-29-exam-load-error-always-blames-network` |
| Thử bỏ thanh tự động điền Android trên ô Điền | thêm `autoCorrect="off"`, cờ `data-lpignore`, `data-1p-ignore`, `data-form-type`; **chưa biết có hiệu quả** (cần máy thật) |
| Pill trạng thái bộ thẻ và nhãn cặp ngôn ngữ nhỏ lại (20 px) | `deck-status-pill.tsx`, `language-pair-badge.tsx` |
| Ô ghép đôi, ô đáp án đề thi và hàng mẫu nhóm không còn viền đen sau khi bỏ trạng thái | nền dùng longhand `borderColor`; mục sổ lỗi `2026-11-29-match-tile-border-turns-black-after-state` |
| **Bàn phím Hangul tự phát triển cho bài Điền** (việc chính, mục 2) | gồm cài đặt, font, khối phản hồi, docs |

Đã merge trước đó (không cần làm lại): #609 (đưa kích thước primitive về Astryx, cỡ chữ giao diện 12/14/16/20), #610 (đổi tên luồng PowerSync `version_exam_content`).

## 2. Bàn phím Hangul: quyết định đã chốt

- **Phạm vi:** chỉ bài Điền (`FillGame`) khi **đáp án là tiếng Hàn** (`isKoreanLanguage(answer.lang)`). Ngôn ngữ khác luôn dùng bàn phím hệ thống. Chưa áp cho ô điền chỗ trống của đề thi (`features/exams/ui/question-view.tsx`).
- **Cài đặt:** `game.fill.device_keyboard` (boolean, mặc định `false`): Cài đặt → Games → Điền → "Dùng bàn phím của thiết bị". Mặc định dùng bàn phím của app.
- **Ghép chữ:** thư viện `es-hangul` (`assemble`, `removeLastCharacter`). Logic thuần ở `features/study/domain/hangul-keyboard.ts` (bố cục Dubeolsik, gõ, xoá từng jamo). Văn bản là nguồn duy nhất, không giữ state ghép riêng.
- **Bố cục:** theo bàn phím Samsung: hàng số 1–0; ba hàng jamo trên lưới 20 đơn vị (phím = 2, hàng giữa thụt nửa phím, Shift và Xoá ở hai đầu hàng 3); hàng dưới `,` | cách (nhãn "한국어") | `.` | Enter. Bố cục jamo đã được kiểm chuẩn Dubeolsik (hai bản review ngoài đòi "sửa bố cục" là **sai**; có test khoá).
- **Hình thức "Native Soft A"** (chủ dự án chọn A trong ba biến thể, B/C đã xoá): khối riêng (nền ngả xanh), phím không viền, bóng đáy rất nhẹ, bo 6 px, bốn loại phím theo màu (số, ký tự, chức năng, cách), Shift bật = `variant="primary"` của Astryx. Font phím: **Pretendard Regular rút gọn** (jamo, số, `,` `.`), 8 KB, đặt ở `apps/web/public/fonts/sb-keys.woff2` kèm giấy phép OFL (`sb-keys-LICENSE.txt`); đổi tên "StudyBloom Keys" vì OFL cấm dùng tên "Pretendard" cho bản đã sửa.
- **Toolbar trong khối:** nút ẩn/hiện bàn phím + Trợ giúp + Kiểm tra theo tỉ lệ 40:60. Khi ẩn, chỉ còn toolbar và dùng bàn phím hệ thống.
- **Mặc định mở/đóng (KB-27, là phỏng đoán):** mở khi con trỏ chính là ngón tay (`pointer: coarse`), đóng với chuột; tự đóng khi có phím cứng gõ vào ô; mở lại bằng nút trên toolbar.
- **Khối phản hồi:** sau khi kiểm tra, khối bàn phím được thay bằng khối phản hồi **cùng chiều cao** (đo từ khối bàn phím) để không dịch layout: sai (đỏ, nút "Tôi đúng" / "Thử lại"), trợ giúp (trung tính, "Thử lại"), đúng (xanh, tự chuyển câu theo logic cũ, không có nút). Đang kiểm tra: phím khoá, nút Kiểm tra có vòng xoay.
- **Tương tác:** rung nhẹ mỗi phím (`haptic('tick')`), giữ phím xoá thì xoá liên tục (0,4 s rồi mỗi 70 ms), key preview (chỉ con trỏ cảm ứng), vòng focus của ô nhập dùng `--focus-outline-color` (trước là `--color-text-info`), placeholder "Nhập đáp án".

### Bài học gốc rễ (đừng lặp lại)

- Trạng thái đổi **nền** của component Astryx phải dùng **variant** của nó (Shift bật = `primary`). Tự tô nền bằng CSS làm foreground (chữ, icon) không đổi theo nền và còn **thua** class nguyên tử của Astryx về độ ưu tiên: lỗi "icon đen trên nền xanh" (KB-15 Enter, KB-37 Shift). Mục sổ lỗi `2026-11-29-hangul-keyboard-active-key-icon-black-on-accent`.
- Class nguyên tử của app mang **bốn** `:not(#\#)`. Muốn ghi đè thuộc tính nó đã đặt (ví dụ `min-width: 0` của nút toolbar) thì bộ chọn cần ít nhất bốn; hai hay ba sẽ thua (xem CSS `data-toolbar-slot` trong `behaviour.css`).

## 3. Quyết định ngày 2026-11-29 (chủ dự án) và việc còn lại

**Đã chốt:** Native Soft A là thiết kế chính thức; vòng redesign kết thúc, không thêm concept. Nút Trợ giúp và thu/mở giữ `variant="secondary"` của Astryx (viền ở chế độ sáng mờ hơn tối là chấp nhận, không override). Desktop mặc định đóng bàn phím, mở bằng tay. Mở rộng bàn phím cho ô điền chỗ trống của đề thi: đồng ý, làm ở task và PR riêng (mục 3.3).

Sửa thêm trước PR: icon của khối phản hồi lệch tâm (sổ lỗi `2026-11-29-feedback-mark-icon-not-centred`); bài học đưa vào skill `astryx-ui-development` (mục "CSS và component Astryx", "Ba cấp kiểm chứng").

### 3.1 Blocker của PR này

Không còn blocker nào: gate chạy trên commit cuối; PR vào `astryx-main`; chỉ merge khi chủ dự án đồng ý.

### 3.2 Blocker của việc phát hành production (không chặn PR, không ghi PASS)

| ID | Việc | Trạng thái | Ai mở khoá |
|---|---|---|---|
| KB-REL-1 | Bật lại E2E và viết hồi quy ảnh vòng đời bàn phím (KB-45), ghi baseline (skill `ui-visual-regression`) | BLOCKED: e2e tắt (`AGENTS.md`, job `e2e` có `if: ${{ false }}`) | Chủ dự án bật e2e |
| KB-REL-2 | Kiểm trên máy thật Android, iOS, PWA, Capacitor: rung, giữ phím xoá bằng ngón tay, key preview, IME native, heuristic phím cứng và thiết bị lai (KB-27), thanh tự động điền Android | NOT_VERIFIED | Cần thiết bị; phiên cloud không có |
| KB-REL-3 | Xác minh PowerSync đang chạy `sync-config.yaml` có luồng `version_exam_content` (#610); nếu "Làm tiếp bài thi" báo "Không mở được lượt làm bài", kiểm tên luồng trên dashboard | NOT_VERIFIED | Chủ dự án (triển khai) |

### 3.3 Bàn phím dùng chung trong code (PR riêng, nhánh `ccr-shared-virtual-keyboard`); chỉ dùng ở bài Điền, không ở đề thi (chủ dự án 2026-11-29)

Kế hoạch, quyết định D1–D5 và tiêu chí SVK-AC-01..17: [`2026-11-29-shared-virtual-keyboard.md`](2026-11-29-shared-virtual-keyboard.md). Bản đồ file mới: `shared/lib/hangul-input.ts` (bộ gõ + gõ/xoá tại con trỏ), `shared/lib/keyboard-mode.ts`, `shared/hooks/use-virtual-keyboard.ts`, `shared/ui/hangul-keyboard.tsx`, `features/preferences` (`input.keyboard.mode`, `useKeyboardMode`, `InputSettingsView`).

### 3.4 Mục theo dõi nhỏ

`curated.errorBody` đã sửa; `ExamLoadError` mặc định dựa vào `navigator.onLine` (chỉ là gợi ý). Màn thấp: 360×640 đã vừa khít, chưa thu gọn thêm.

## 4. Bản đồ file

| Phần | File |
|---|---|
| Logic thuần (bố cục, gõ, xoá) | `apps/web/src/features/study/domain/hangul-keyboard.ts` (+ `.test.ts`) |
| Giao diện bàn phím | `apps/web/src/features/study/ui/hangul-keyboard.tsx` (+ `.test.tsx`) |
| Khối phản hồi | `apps/web/src/features/study/ui/fill-feedback-dock.tsx` |
| Tích hợp vào bài Điền | `apps/web/src/features/study/ui/fill-game.tsx`, `screens/fill-game-host.tsx` (đọc cài đặt), `screens/study-mode-factory.tsx`, `hooks/use-device-keyboard.ts` |
| Cài đặt | `features/preferences/domain/preferences.ts` (`game.fill.device_keyboard`), `features/study/ui/game-settings-section.tsx` |
| Chuỗi | `l10n/messages/study.ts` (`study.fill.keyboard.*`, `study.fill.feedback.*`, `study.fill.placeholder`), `l10n/messages/settings.ts` |
| CSS | `apps/web/src/shared/styles/behaviour.css` (khối `data-hangul-keyboard`, `data-feedback-dock`, `@font-face` "StudyBloom Keys") |
| Font | `apps/web/public/fonts/sb-keys.woff2`, `sb-keys-LICENSE.txt` |
| Tài liệu | `docs/product/business-rules.md` (luật bàn phím Điền), `docs/screens/actions.yaml` (`ACT-C-GAME-FILL-KEYBOARD`) |
| Chụp ảnh vòng đời | `scripts/verify-fill-keyboard.mjs` |
| Sổ lỗi mới | `docs/defects/2026-11-29-*` (5 mục: lời nhắn lỗi, viền đen, luồng PowerSync, lỗi bố cục/ㅊ NOT_A_BUG, icon đen) |

## 5. Cách kiểm chứng

```bash
pnpm install
pnpm --filter @memox/web exec vitest run src/features/study src/shared/styles src/ui-guard.test.ts src/architecture-guard.test.ts
pnpm --filter @memox/web run typecheck && pnpm --filter @memox/web run lint
pnpm astryx doctor            # trong apps/web; trước bàn giao: 24 đạt, 0 cảnh báo, 0 lỗi
pnpm gate --base origin/astryx-main   # trước bàn giao: qua hết
# ảnh vòng đời (cần bản build e2e):
node scripts/e2e-build.mjs
(cd apps/web && pnpm exec vite preview --outDir dist-e2e --port 4173) &
node scripts/verify-fill-keyboard.mjs /tmp/kb-shots
```

Trạng thái lúc bàn giao: `typecheck`, `lint`, các test trên, `astryx doctor` và `pnpm gate` đều qua; ảnh đã chụp ở 360×640, 360×800, 390×844, 430×932, 1280/1440/1920, sáng và tối. Số đo: nền khối và phím tương phản 1,47–1,51; icon Shift trên nền xanh 9,64:1; các vùng giữ nguyên toạ độ từ nhập sang kết quả (lệch 0 px).

## 6. Luật của repo cần nhớ

- Đọc `AGENTS.md` và `CLAUDE.md` trước. Không tự mở subagent. Không commit/push/PR khi chủ dự án chưa duyệt (trừ khi họ ra lệnh rõ). E2E đang tắt.
- Lỗi do người dùng báo luôn ghi sổ lỗi (`defect_log`), kể cả `NOT_A_BUG`; hook Stop kiểm. Một số tin nhắn là nhận xét thiết kế, khi đó ghi một dòng `Sổ lỗi: không ghi — <lý do>` ở tin nhắn cuối.
- Chụp ảnh mặc định chỉ ở 360 và 1440 px; bộ ảnh bàn phím dùng thêm cỡ vì chủ dự án yêu cầu.
- Màu dùng token, không hardcode; trạng thái đổi nền thì dùng variant Astryx (mục 2).
