# Kế hoạch: bàn phím Hangul dùng chung trong code, chỉ dùng ở bài Điền, 2026-11-29

> **Thu hẹp phạm vi (chủ dự án, 2026-11-29): bàn phím ảo chỉ ở bài Điền (Fill), không ở đâu khác.** Câu điền của đề thi **không** dùng bàn phím này (batch 4–5 đã gỡ bằng revert; mọi chỗ dưới đây nhắc đề thi, Exam, `question-view.tsx`, SVK-AC-06, SVK-AC-11 phần đề thi, batch 4–5 là **không còn áp dụng**). Còn lại: batch 1–3 và 6 (bộ gõ có con trỏ, cài đặt chung `input.keyboard.mode`, `HangulKeyboard`/`useVirtualKeyboard` ở `shared/`, mở lại phiên Fill xoá đáp án gõ dở). Cài đặt chỉ ảnh hưởng bài Điền.

Nhánh `ccr-shared-virtual-keyboard`, tách từ nhánh của PR ntgptit/study-bloom#612 (bàn phím Hangul Native Soft A). PR riêng, đặt base là nhánh của #612 cho tới khi #612 được merge, rồi đổi base sang `astryx-main`.

Thiết kế Native Soft A đã chốt (chủ dự án 2026-11-29): không tạo concept mới, giữ bố cục phím, token, state tương tác. Việc này chỉ tái cấu trúc để dùng chung và thêm chỗ dùng mới.

## 1. Quyết định của chủ dự án (2026-11-29, bản chốt)

Nguyên tắc: KISS, YAGNI, DRY. Đây là nhập từ vựng và đáp án ngắn, không phải trình soạn thảo hay IME hoàn chỉnh. Không framework đa ngôn ngữ, plugin, registry bàn phím hay engine cho Writing.

| # | Hạng mục | Quyết định |
|---|---|---|
| D1 | Cài đặt | Một preference chung `input.keyboard.mode` = `auto` \| `custom` \| `system`, ở Cài đặt → Nhập liệu (chuyển từ Games → Điền). `auto`: mở trên cảm ứng, đóng với chuột, tự thu khi gõ phím cứng. `custom`: mặc định mở ở mọi thiết bị (Q7), không tự thu. `system`: bàn phím thiết bị. Ngôn ngữ chưa hỗ trợ luôn dùng bàn phím thiết bị. Thu/mở bằng tay được tôn trọng trong ngữ cảnh hiện tại, không tự mở lại mỗi lần render |
| D2 | Toolbar | Bàn phím chỉ lo nhập và điều khiển bàn phím. Fill game đưa Trợ giúp + Kiểm tra vào toolbar như hiện nay; đề thi chỉ có thu/mở. Kiểm tra, Trước, Câu tiếp, Nộp bài thuộc consumer |
| D3 | Enter | Callback của consumer. Fill game: Kiểm tra. Đề thi: theo đặc tả nhập liệu (xem mục 5); không tự nộp, chấm, chuyển câu. Câu khoá/chỉ đọc: không làm gì. Không dựng framework hành động Enter |
| D4 | Khối bàn phím | Mobile: khối ở đáy vùng hiển thị, nội dung câu hỏi cuộn phía trên; không che ô nhập hay nút nghiệp vụ; không tràn ngang; không hai bàn phím cùng lúc; safe area không cộng hai lần. Ưu tiên bố cục đơn giản bằng component và CSS có sẵn; xử lý visual viewport chỉ khi tái hiện được vấn đề |
| D5 | Mở lại phiên Fill game | Xoá đáp án đang gõ dở của câu hiện tại, hiện placeholder, reset Shift. Không đụng tiến độ phiên, câu đã xong, kết quả, SRS, lịch sử. Chỉ áp cho Fill game khi mở lại phiên; đề thi giữ quy tắc lưu và khôi phục đáp án hiện hành; không áp khi render lại, thu/mở bàn phím, đổi cách nhập trong cùng phiên |
| Q5 | Ghép, con trỏ, vùng chọn | Giữ `es-hangul`. Gõ liên tục ghép jamo; Backspace xoá từng jamo; giữ Backspace như đã duyệt. Sửa tại con trỏ và thay vùng chọn ở mức cơ bản; không ghép/xoá nhầm chữ không liên quan. Không composition range, lịch sử, lưu trạng thái ghép hay máy trạng thái IME |
| Q6 | `auto` trên thiết bị lai | Giữ heuristic hiện tại; không đoán phần cứng; không tự mở lại khi chạm để chọn chữ hay chỉnh con trỏ. Hành vi trên máy thật ghi NOT_VERIFIED nếu chỉ thử bằng giả lập |
| Q7 | `custom` trên desktop | Mặc định mở khi vào ô nhập phù hợp; vẫn thu/mở bằng tay; phím cứng vẫn gõ |

SVK-DEF-01 (gõ tiếp sau khi mở lại phiên có ghép vào chữ cũ không): **không còn áp dụng** vì D5 xoá đáp án gõ dở khi mở lại phiên.

## 2. Nghiệp vụ (nguồn)

| Nguồn | Luật |
|---|---|
| `business-rules.md` "Bàn phím của bài Điền" | Hangul của app cho đáp án tiếng Hàn; `inputmode="none"`; phím cứng vẫn gõ; cài đặt trả về bàn phím hệ thống; ngôn ngữ khác luôn dùng bàn phím hệ thống |
| `topik-exam-client.md` TPK-CLI-18 | Câu `fill` nhập bằng ô chữ; server chấm (NFC, không phân biệt hoa thường, gộp khoảng trắng); client không chấm |
| `topik-exam-client.md` TPK-CLI-15 | Hết giờ: khoá nhập, nộp, sang kết quả |
| `topik-exam-client.md` §bố cục | Ô nhập giữ cỡ primitive (16 px, cao 44 px); hàng hành động "Trước" + "Kiểm tra"/"Câu tiếp"; từ `md`: 1–8, Enter, ←/→, Esc |
| `features/exams/AGENTS.md` | Đáp án, lời giải chỉ hiện khi câu khoá hoặc đã nộp; không viết số câu, thời lượng, điểm vào code |

## 3. Hiện trạng (commit `008d5451`)

| Phần | Ở đâu | Dính Fill game? |
|---|---|---|
| Bộ gõ thuần: bố cục Dubeolsik, `typeHangulKey`, `eraseHangulKey`, `isKoreanLanguage` | `features/study/domain/hangul-keyboard.ts` | Không, nhưng chỉ sửa ở **cuối chuỗi** |
| UI bàn phím (`value`, `onChange`, `onEnter`, `toolbar`, `isOpen`, `isDisabled`) | `features/study/ui/hangul-keyboard.tsx` | Không |
| Mở/đóng: `pointer: coarse`, đóng khi gõ phím cứng, `inputMode="none"`, nút thu/mở, đo chiều cao khối | rải trong `features/study/ui/fill-game.tsx` | Có (trộn với phase) |
| Khối phản hồi | `features/study/ui/fill-feedback-dock.tsx` | Riêng Fill game, không dùng lại |
| Cài đặt | `useDeviceKeyboardPreference` đọc `game.fill.device_keyboard` | Tên khoá gắn Fill game |
| CSS | `shared/styles/behaviour.css` (`data-hangul-keyboard`, `data-key`, font "StudyBloom Keys") | Không |
| Ô điền đề thi | `features/exams/ui/question-view.tsx`: `TextInput` của Astryx, `onAnswer(value.slice(0, 200))`, `isReadOnly` khi khoá/xem lại, không có xử lý Enter riêng; `EXAM_LANGUAGE = 'ko'` | — |

Preference: mỗi khoá một dòng `user_preferences`, giá trị JSON, giá trị lạ/thiếu về mặc định, khoá cũ được giữ (đã có tiền lệ khoá "Legacy"). Đọc tương thích được, không cần migration SQL.

## 4. Kiến trúc

```
Consumer (feature)        FillGame adapter            Exam adapter
                          phase, chấm, SRS,           onAnswer, khoá câu, server chấm,
                          FillFeedbackDock, Enter=submit   Enter theo D3, giới hạn 200
                                  │                          │
shared/hooks/use-virtual-keyboard.ts   hiện/ẩn (auto|custom|system), phím cứng, inputMode,
                                       con trỏ/vùng chọn của ô nhập, đo khối, cuộn tới ô
shared/ui/hangul-keyboard.tsx          UI Native Soft A (không đổi hình), toolbar do consumer đưa
shared/lib/hangul-input.ts             bố cục Dubeolsik + ghép/xoá jamo (es-hangul) + gõ/xoá tại con trỏ
features/preferences                   input.keyboard.mode (+ đọc tương thích khoá cũ)
```

- `shared/` không import `features/`, `infrastructure/` (luật I1): consumer đọc preference rồi truyền xuống.
- Batch 1 xem lại (2026-11-29): bỏ `text-editing.ts` và interface `InputEngine` (trừu tượng cho ngôn ngữ chưa có). Còn hai hàm `typeHangulAt`, `eraseHangulAt` trong `hangul-input.ts`, nhận một cờ `joinBefore` do hook giữ: đúng khi phím trước là của bàn phím ảo, sai sau khi con trỏ bị di chuyển hay bàn phím khác gõ. Đó là cách nhỏ nhất để không ghép nhầm vào chữ không liên quan.
- Governance mode A (`design-system-governance`): `HangulKeyboard` → `CREATE` ở `shared/ui` (Astryx không có bàn phím ảo; repo chưa có; đủ 2 nơi dùng thật: Fill game và đề thi). Không token mới, không variant mới, không đổi theme. CSS giữ ở `behaviour.css`.
- Phương án đơn giản đã loại: export `HangulKeyboard` qua `@/features/study`. Nhanh nhưng làm `exams` phụ thuộc `study`, và logic mở/đóng vẫn nằm trong `FillGame`.

## 5. Batch

Mỗi batch là một nhóm commit nhỏ, có bằng chứng nghiệm thu riêng. Refactor (không đổi hành vi) tách commit khỏi tính năng.

| Batch | Việc | Bằng chứng nghiệm thu |
|---|---|---|
| **1. Lõi thuần** | (a) chuyển bộ gõ sang `shared/lib/hangul-input.ts`, giữ nguyên test (refactor); (b) gõ/xoá tại con trỏ, thay vùng chọn (`typeHangulAt`, `eraseHangulAt`) | test cũ của bộ gõ chạy nguyên; test mới cho mọi kịch bản mục 7 phần "Sửa văn bản"; typecheck, lint |
| 2. Preference | `input.keyboard.mode` + đọc tương thích `game.fill.device_keyboard` (true → `system`, còn lại → `auto`); nhóm Cài đặt → Nhập liệu; đổi Fill game sang khoá mới; sổ màn hình | test domain đọc/ghi và tương thích; test màn cài đặt; ảnh 360/1440 sáng/tối của nhóm cài đặt |
| 3. Hook + UI dùng chung | `use-virtual-keyboard` (hiện/ẩn theo mode, phím cứng, IME, con trỏ), chuyển UI sang `shared/ui`, Fill game dùng hook; D5 xoá đáp án gõ dở khi mở lại phiên | test Fill game hiện có qua mà không đổi kỳ vọng; `verify-fill-keyboard.mjs` cho lại số đo của PR #612 (lệch 0 px, tương phản như cũ) |
| 4. Đặc tả bố cục đề thi | `ui-design-planning`: khối dính đáy, visual viewport, safe area, cuộn tới ô; đăng ký state/hành động ở `docs/screens/` | bản đặc tả được chủ dự án duyệt |
| 5. Áp vào đề thi | `question-view.tsx` + màn làm bài; Enter theo D3; khoá câu, hết giờ | test component; ảnh 360×640 (câu dài), 360/1440 sáng/tối, Luyện tập và Thi thử, đề Đọc và Nghe |
| 6. Tài liệu | `business-rules.md`, `topik-exam-client.md`, sổ màn hình, WBS, handoff | `registry --check`, `validate` |

## 6. Tiêu chí chấp nhận

| ID | Tiêu chí |
|---|---|
| SVK-AC-01 | Fill game và câu điền của đề thi dùng chung một `HangulKeyboard` |
| SVK-AC-02 | Không có bản sao bộ gõ Hangul |
| SVK-AC-03 | Gõ và xoá jamo đúng |
| SVK-AC-04 | Sửa đáp án ngắn tại con trỏ và vùng chọn |
| SVK-AC-05 | Mở lại phiên Fill game xoá đáp án gõ dở, giữ tiến độ |
| SVK-AC-06 | Mở lại đề thi giữ nguyên đáp án đã lưu |
| SVK-AC-07 | Preference `auto`/`custom`/`system` hoạt động |
| SVK-AC-08 | Preference cũ được đọc tương thích |
| SVK-AC-09 | Bàn phím thiết bị và bàn phím vật lý vẫn dùng được |
| SVK-AC-10 | Enter không nộp bài hay chuyển câu ngoài ý muốn |
| SVK-AC-11 | Câu đã khoá hoặc hết giờ không nhận nhập liệu |
| SVK-AC-12 | Chuyển câu không mang Shift, giữ phím xoá hay trạng thái nhập sang câu mới |
| SVK-AC-13 | Mobile 360×640 không che ô nhập, không tràn ngang |
| SVK-AC-14 | Sáng/tối giữ chất lượng Native Soft A |
| SVK-AC-15 | Không hồi quy logic Fill game, SRS, đề thi |
| SVK-AC-16 | Theo luật phụ thuộc và design system Astryx |
| SVK-AC-17 | Quality gate cuối qua |

## 7. Kịch bản test

Test theo nghiệp vụ và tiêu chí trên, tránh test trùng hoặc test chi tiết cài đặt. Không dựng bộ test IME/Unicode toàn diện.

| Cấp | Kịch bản |
|---|---|
| Unit (node) `hangul-input` | 한국어 từ jamo; phụ âm kép, nguyên âm Shift; phụ âm cuối chuyển sang âm tiết sau; số, dấu cách; xoá từng jamo; giữ Backspace (9 lần: 한굯어사 → 하); chèn giữa chuỗi; không ghép sau khi con trỏ bị di chuyển; thay vùng chọn |
| Unit `preferences` | khoá mới thắng; khoá cũ true → `system`; thiếu cả hai → `auto`; giá trị lạ → mặc định |
| Unit (jsdom) `use-virtual-keyboard` | mặc định theo mode và `pointer: coarse`; `auto` thu khi gõ phím cứng, `custom` không; thu/mở bằng tay giữ qua render; `inputMode` chỉ `none` khi đang mở; Enter bị bỏ qua khi IME đang ghép |
| Component Fill game | test hiện có (đúng, sai, Trợ giúp, hiện đáp án, Thử lại, chuyển câu); mở lại phiên xoá đáp án gõ dở |
| Component đề thi | câu fill + mode cho phép → có bàn phím; gõ → `onAnswer`; giới hạn 200; khoá/hết giờ → phím vô hiệu; xem lại → không bàn phím; `system` → không bàn phím; trắc nghiệm không có bàn phím; Enter ảo không nộp, không chuyển câu; đổi câu reset Shift |
| Trình duyệt (script Playwright, không phải e2e) | `verify-fill-keyboard.mjs` (hồi quy Fill game); script đề thi: 360×640 câu dài, mở/đóng, khoá, desktop `auto` và `custom`, sáng/tối, các cỡ chủ dự án yêu cầu |
| E2E | chờ bật lại (KB-REL-1) |
| Thiết bị thật | KB-REL-2 |

## 8. Blocker (giữ nguyên, không ghi PASS)

KB-REL-1 (e2e và hồi quy ảnh), KB-REL-2 (thiết bị thật), KB-REL-3 (PowerSync `version_exam_content`): xem `2026-11-29-hangul-keyboard-handoff.md` mục 3.2. Thêm cho việc này: kiểm visual viewport và bàn phím ảo dính đáy trên iOS Safari và Android Chrome thật (thuộc KB-REL-2).
