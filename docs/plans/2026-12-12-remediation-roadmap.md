# Lộ trình khắc phục chung: rà soát 2026-12-12 và review chéo M24

> Trạng thái: **đã chốt, sẵn sàng thực thi**. Chưa có thay đổi mã nào.
>
> Chủ dự án giao phiên rà soát tự quyết ngày 2026-12-12: "Hãy tự quyết định điều tốt nhất cho dự án rồi cung cấp prompt để 1 session khác thực hiện". Mọi dòng ở mục "Quyết định" do phiên rà soát chốt theo uỷ quyền đó, không phải chủ dự án chọn từng dòng. Chủ dự án đổi được bất cứ dòng nào.
>
> File này xếp một thứ tự chung cho hai kế hoạch, nêu chỗ hai kế hoạch đụng nhau, ghi quyết định và cách chạy. Bước chi tiết nằm ở từng kế hoạch, không chép lại ở đây. Tiến độ ghi ở khối M26 của [`wbs.md`](wbs.md).

## Hai nguồn

| | Rà soát dự án | Review chéo M24 |
|---|---|---|
| Kết quả | [`2026-12-12-audit-findings.md`](2026-12-12-audit-findings.md) | [`report.md`](../process/m24-cross-review/report.md), `findings/<id>.md`, [`ledger.md`](../process/m24-cross-review/ledger.md) |
| Kế hoạch | [`2026-12-12-audit-remediation.md`](2026-12-12-audit-remediation.md): NV 1–10, QĐ-1…9 | [`2026-12-12-m24-review-fixes-plan.md`](2026-12-12-m24-review-fixes-plan.md): WP-A…F (NV 0–23), D1…D6 |
| Commit được soát | `main` 71ca6458 | `rewrite/shadcn` 1f133bae, trước `main` 83 commit |
| Soát gì | cả repo: cổng kiểm, đo màn bằng máy, production, tài liệu, dung lượng, dependency | từng màn và từng đường code: 153 dòng route × 3 lượt đo, thao tác tay, đọc code ngoài giao diện |
| Ra gì | 7 nhóm vấn đề vận hành và quy trình; 2 màn đỏ trên `main` | 22 mục lỗi cụ thể, hai bên đồng thuận; 20 mục còn trên `main` |

Hai đợt gần như không trùng mục: review chéo tìm lỗi trong từng màn, rà soát tìm lỗi của cả hệ thống. Chúng gặp nhau ở gốc "máy đo báo sạch ở chỗ chưa đo". Bảng kiểm lại 22 mục trên `main`, số đo mới và phần mỗi đợt bỏ lọt: mục "Đối chiếu với review chéo M24" của [`2026-12-12-audit-findings.md`](2026-12-12-audit-findings.md).

Nhánh `plan/audit-remediation` (PR #761) đã gộp `review/m24-cross-review` (826a1727), nên mọi đường dẫn ở trên mở được trên cùng một nhánh.

## Cách chạy

- **Ai làm.** Một phiên Lead theo skill `agent-team`, do chủ dự án mở bằng `/agent-team`. Lead điều phối; phiên con làm code và test theo vai trò; tối đa 3 phiên con cùng lúc, kể cả Reviewer.
- **Mỗi bước** là một dòng của bảng "Thứ tự chung", một nhánh và một PR:
  1. Nhánh mới từ `origin/main` mới nhất.
  2. Làm theo nhiệm vụ của kế hoạch gốc, cộng mục "Điểm bổ sung" và quyết định ở file này. Số dòng trong hai kế hoạch tính theo `main` f08f58b8: mở code xác nhận lại trước khi sửa.
  3. Kiểm chứng như kế hoạch gốc ghi. Phạm vi đo tương xứng phạm vi thay đổi (`AGENTS.md`, `docs/runbooks/verify-screen.md:72`).
  4. Mở PR. Merge `origin/main` mới nhất vào nhánh, chạy `pnpm gate` một lần.
  5. Một phiên Reviewer soát diff, lệnh đã chạy, và ảnh chụp mới nếu có đổi giao diện. ĐẠT thì Lead cập nhật dòng 26.N của `wbs.md` trong chính nhánh đó, gộp, rồi theo dõi bản deploy Vercel tới `READY`.
- **Bước 0** không cần Reviewer: chủ dự án đồng ý gộp PR #761 ngay trong prompt mở phiên Lead.
- **Không dừng chờ chủ dự án.** Quyết định đã chốt ở dưới. Hai việc ghi vào production chỉ làm khi chủ dự án ra lệnh trong phiên: áp migration của CODE-002, và chạy câu lệnh sửa `version` (NV 4 phần B). Lead chuẩn bị xong thì báo một dòng "sẵn sàng" rồi làm bước kế; hai việc này không chặn bước nào khác. Triển khai `sync-config.yaml` lên PowerSync là việc của chủ dự án, sau khi migration đã áp.
- **Song song** được khi hai bước không sửa chung file. Các cặp phải làm lần lượt nằm ở mục "Phụ thuộc chéo".
- **Ảnh.** Chỉ dùng ảnh chụp mới bằng `verify:screen`; ảnh có sẵn trong repo không phải bằng chứng. Ảnh trước và sau gửi chủ dự án trong phiên. Chỉ commit ảnh mà sổ lỗi cần dẫn, vào `docs/process/<đợt>/shots/`.
- **Dừng thật** chỉ trong ba trường hợp: Reviewer KHÔNG ĐẠT mà hai bên không thống nhất sau một lượt bàn lại; một bước cần việc ngoài kế hoạch và không đảo được; chạm giới hạn sử dụng. Khi dừng, ghi bước, lý do và việc kế tiếp vào dòng 26.N.
- **Phiên mới tiếp quản** (phiên cũ lỗi hoặc hết giới hạn): đọc khối M26 của `wbs.md`, làm tiếp WP đầu tiên chưa ✅.
- **Báo cáo.** Sau mỗi PR gộp xong: một dòng gồm bước, PR, lệnh đã chạy với kết quả thật, phiên Reviewer. Cuối cùng: bảng tổng, phần chưa chạy và lý do, danh sách việc chờ chủ dự án. Ghi "e2e đang tắt".

## Thứ tự chung

Xếp theo mức hại: sai dữ liệu, rồi hỏng luồng, rồi `main` đỏ, rồi máy kiểm, rồi lệch đặc tả, cuối cùng là dọn dẹp. Số bước trùng số WP của khối M26 trong `wbs.md` (bước N là 26.N).

| Bước | Việc | Kế hoạch | Còn chờ gì | Vì sao ở vị trí này |
|---|---|---|---|---|
| 0 | Gộp nhánh tài liệu vào `main` (PR #761) | NV 0 của review, đổi theo KH-1 | — | Sổ lỗi của mọi bản sửa trỏ tới `findings/` và hai kế hoạch |
| 1 | WP-B: CODE-001, CODE-002, CODE-003 | review NV 3–5 | Áp migration: lệnh của chủ dự án. Deploy sync-config: chủ dự án | Sai dữ liệu: lượt thi thừa, kết quả lượt thử vào thống kê, số đồng bộ sai |
| 2 | NV 4: lịch sử migration | rà soát | Phần B: lệnh của chủ dự án | Phần A (script `--check`) nên có trước khi migration của CODE-002 được áp lên production |
| 3 | WP-C: UI-C-007, UI-A-001, UI-A-004 | review NV 6–8 | — | Hỏng luồng: ở 360×640 không bấm được Xong, Trước |
| 4 | WP-A: CODE-004; kiểm lại UI-C-001, UI-C-002 | review NV 1–2 | — | Máy kiểm bỏ sót; nhỏ, không đổi hành vi |
| 5 | NV 1: trang bộ thẻ có bộ con | rà soát | — | `main` đang đỏ theo máy đo của repo |
| 6 | NV 2: hero trang Học | rà soát | — | Như trên; cùng màn với NV 9, 15, 21 của review |
| 7 | NV 3: lệnh `verify:site` | rà soát | — | Các bước sau đo đủ mọi dòng của route đã đổi |
| 8 | WP-E: UI-A-002, UI-A-003, UI-A-007 | review NV 12–14 | — | Thiếu trạng thái, thiếu hỏi lại trước khi mất nội dung |
| 9 | WP-F: UI-C-005, UI-C-008, UI-A-006, UI-C-003, UI-C-004, UI-C-006, UI-C-009, UI-A-005 | review NV 15–22 | — | Lệch đặc tả |
| 10 | WP-D: UI-C-010, UI-A-008; `row-misalign` chặn ở 1440 | review NV 9–11 | — | Trên `main` máy chỉ cảnh báo |
| 11 | NV 6: `theme-color`; NV 7: dependency thừa (hai PR) | rà soát | — | Độc lập, xen vào lúc nào cũng được |
| 12 | NV 5: tài liệu nguồn sự thật | rà soát | — | Sau bước 9 và sau khi khối M26 đã có trên `main`, vì cùng sửa `business-rules.md` và `wbs.md` |
| 13 | NV 9 phần A và B: khung trang | rà soát | Phần C không thuộc lộ trình | Sau bước 8, 9 vì cùng sửa `dashboard-view.tsx`, `group-templates-view.tsx` |
| 14 | NV 8: dung lượng repo | rà soát | — | Sau bước 4 vì cùng sửa `check-structure.mjs` |
| 15 | NV 10: lượt kiểm mỗi đêm | rà soát | — | Cần `verify:site` của bước 7 |
| 16 | `ActionGroup` kẹt dạng xếp chồng | nhánh `review/m24-r2-p8-check`, file `docs/process/m24-home-review/r2/p8/review.md` | — | Lỗi đã biết, có sẵn phân tích; độc lập, xen vào lúc nào cũng được |

NV 23 của review (đóng việc) làm sau bước 10. Bước 5 và 7 không chờ bước 6; chỉ tiêu chí "toàn site xanh" của NV 3 chờ NV 2.

## Phụ thuộc chéo

- **Migration.** Production đang lệch `version` ở 115 dòng lịch sử. Migration của CODE-002 áp qua MCP sẽ là dòng lệch thứ 116 nếu không sửa `version` ngay (`docs/runbooks/production.md` §1 bước 2). Sau khi áp, chạy `scripts/migration-history.mjs --check` (NV 4 phần A).
- **Trang Học (`/study`).** Bốn nhiệm vụ cùng màn: NV 2 của rà soát (`home-next.tsx`), NV 9 (`home-learning-blocks.tsx`, `class-ticket.tsx`), NV 15 (`home-top-row.tsx`), NV 21 (chuỗi `home.next.exam.*`) của review. Khác file, không xung đột khi gộp. Mỗi lần sửa phải đo đủ 7 dòng của `/study`; 3 dòng đang đỏ (hở 149 px) cho tới khi NV 2 xong, nên tiêu chí của NV 9, 15, 21 là "không thêm lỗi so với trước khi sửa".
- **Trang một bộ thẻ.** NV 1 của rà soát (`deck-detail-view.tsx`) và NV 18 của review (`deck-card-list.tsx`: thêm chữ "n nấc") cùng màn. Sau NV 18 đo lại cả dòng `--seed tree --states data` của `/decks/…d010`.
- **`scripts/check-structure.mjs`.** NV 2 của review thêm kiểm `import type` cho I2; NV 8 của rà soát thêm luật G5. Làm lần lượt, không song song.
- **Gốc trang quản trị.** NV 9 phần A của rà soát thay 17 gốc trang và đòi 0 pixel khác so với `main`. Hai file trong đó cũng được review sửa: `dashboard-view.tsx` (NV 22), `group-templates-view.tsx` (NV 14). `admin-chapter-view.tsx:46` dùng gốc `max-w-200`, là biến thể thứ năm chưa nằm trong 4 biến thể NV 9 đã đếm; NV 16 của review giới hạn cột Soạn ở 720 px trong gốc đó.
- **`docs/plans/wbs.md`.** Mỗi bước sửa dòng 26.N của mình; NV 5 của rà soát sửa `wbs.md:601`, `:816` và vài dòng đầu file. Lead sửa dòng 26.N ngay trước khi gộp, sau khi đã merge `origin/main` vào nhánh, để hai nhánh không sửa hai dòng kề nhau cùng lúc.
- **Kết nối lọt ra ngoài khi đo.** T1 của review phải nạp `t1/local-browser.cjs` (Chromium chạy sau một proxy đóng ở loopback) để không gọi dịch vụ thật. Rà soát đếm được ít nhất 35 kết nối tới PowerSync thật không bị `cutBackend` chặn. NV 3 bước 5 của rà soát xét dùng lại cách của T1.
- **Sổ lỗi.** Mục sinh từ cả hai đợt ghi `found_by: review`, dẫn `findings/<id>.md` hoặc `2026-12-12-audit-findings.md`.

## Quyết định

Giữ mã gốc của từng kế hoạch (QĐ-n của rà soát, Dn của review). KH-n là quyết định nảy ra khi gộp. Các phương án đầy đủ nằm ở kế hoạch gốc. D1 của review (hai nút thích) và D1 của `project-brief.md` (trong QĐ-5) là hai chuyện khác nhau.

| Mã | Câu hỏi | Chốt | Vì sao |
|---|---|---|---|
| KH-1 | Đưa tài liệu của hai đợt lên `main` thế nào | Gộp `plan/audit-remediation` qua PR #761. Thay cho D6 của review | Mọi bản sửa phải dẫn được tới `findings/` và kế hoạch. Nhánh chỉ có tài liệu, gate không có vùng nào |
| QĐ-1 | Sửa cột `version` của 115 dòng lịch sử migration trên production | Sửa. Lead chuẩn bị câu lệnh và bảng sao lưu; chỉ chạy khi chủ dự án ra lệnh trong phiên | Không sửa thì `supabase db push` sẽ áp lại 115 migration. Ghi vào production chỉ làm theo lệnh chủ dự án (skill `agent-team`; M25 cũng làm vậy) |
| QĐ-2 | Hero trang Học: vẽ lại hàng bộ thẻ, hay bỏ luật đó | Vẽ lại. Slide Ôn tập có tối đa 3 hàng bộ thẻ; slide Học mới dùng cùng kiểu hàng (sửa §6f mục 6 và `ST-C-HOME-NEXT-LEARN` trước code). Điện thoại: chỉ vẽ khi `fold-budget` ở 360×640 còn sạch; không thì chỉ vẽ từ `xl` và ghi ngoại lệ vào §6f | §6f mục 4, sổ đăng ký và ảnh mẫu S05b cùng ghi 3 hàng. Domain đã tính `decks` cho cả `review` lẫn `learn`. Mỗi slide có một phần giữa thì hết khoảng hở 149 px mà không cần `data-allow-space` |
| QĐ-3 | Câu chữ `AGENTS.md`, skill `agent-team` về việc đo màn | Đổi: việc giao diện đo mọi dòng của route đã đổi bằng `pnpm verify:site --route` | Hai màn đỏ trên `main` dù nhánh sửa báo đã đo sạch |
| D1 | UI-C-004, hai nút thích chương | (a) Giữ trái tim trên thanh đọc, bỏ nút "Thích chương" cuối chương, sửa ảnh mẫu S33 | `DESIGN.md:15` ghi rõ không có hai nút làm cùng một việc; xem KH-3 |
| D2 | UI-C-003, mức thuộc ở hàng thẻ | (a) Thêm chữ "n nấc" nhìn thấy được, sửa ảnh mẫu S16, S22 | `DESIGN.md:37` ghi cả thanh lẫn chữ; màn thống kê đã có chữ |
| D3 | UI-C-006, lời hẹn ở màn xong Học mới | (a) Hiện khoảng ôn đang lưu của hộp 1 bằng `msToDays` | Đúng dữ liệu, cùng cách hiện với Cài đặt |
| D4 | UI-C-009, động từ tiếng Anh | "Continue" | Mọi chỗ còn lại đã dùng "Continue" |
| D5 | UI-A-005, nhãn đếm của hàng đợi Tổng quan | (b) Bỏ con số | Mỗi dòng đã có số riêng; bỏ thì hết đọc nhầm |
| KH-2 | P7 (các phần cùng hàng thẳng nhau) có áp từ 768 px không | Áp ở 1440, bề rộng của `--final`. Sửa theo WP-D, đo sạch, rồi cho `row-misalign` chặn từ 1280 px trở lên. 768 và 1024 giữ cảnh báo | Lượt `--final` toàn site trên `main` chỉ có 5 route cảnh báo P7 ở 1440, đều thuộc WP-D. 768 và 1024 đã bỏ khỏi `--final` (chủ dự án 2026-12-11) |
| KH-3 | Ảnh mẫu đã duyệt trái câu chữ của `DESIGN.md` thì theo bên nào | Câu chữ rõ ràng của `DESIGN.md` thắng. Ảnh mẫu lệch thì sửa ảnh mẫu, bằng ảnh chụp mới từ màn đã sửa. Chỗ `DESIGN.md` không nói thì ảnh mẫu vẫn là luật (như UI-C-005) | Chủ dự án nói ngày 2026-12-12 rằng ảnh màn hình trong repo đều là ảnh cũ. Giao thức review cũng ghi concept không thắng luật đã ghi |
| QĐ-4 | Ba chỗ cũ trong `AGENTS.md` | Sửa `AGENTS.md:5` (nguồn sự thật của schema) và `:93` (tên RPC) như NV 5 phần B. Giữ nguyên `:92` ("dùng chung với StudyBloom v1") | v1 còn dùng database này hay không chỉ chủ dự án biết; giữ câu cảnh báo thì không hại |
| QĐ-5 | Câu hỏi sản phẩm mở từ tháng 11 (D1 của `project-brief.md`; R1, R3, R5 của `business-rules.md` §7) | Ghi "code đang làm gì" cạnh từng câu và đánh dấu chốt theo hành vi hiện tại. Không đổi code. Chỗ code khác đề xuất cũ thì liệt kê cho chủ dự án | Ghi lại sự thật thì không đổi hành vi nào |
| QĐ-8 | Khung trang dùng chung theo bốn loại màn | Làm phần A và B. Phần C không thuộc lộ trình này | Phần C đổi bố cục theo gu. Chủ dự án xem bảng soát của phần B rồi mới chọn màn làm mẫu, để không mở thêm một vòng làm lại giao diện |
| QĐ-6 | Gỡ khoảng 257 MB của `apk/` không công cụ nào đọc | Gỡ. Trước khi gộp, tạo nhánh `backup/main-<ngày>` ở commit ngay trước đó, như hai nhánh backup đang có. Không viết lại lịch sử | Mỗi phiên cloud đều phải tải cả cây thư mục. Mọi file vẫn nằm trong lịch sử git và nhánh backup |
| QĐ-7 | Ảnh bằng chứng trong repo | Gỡ ảnh của ba thư mục cũ; giữ `ui-exemplars/`. Ảnh bằng chứng mới chỉ được nằm ở `docs/process/<đợt>/shots/`, trong thư mục có README ghi commit và ngày; luật G5 giữ điều này. Thư mục bằng chứng gỡ ảnh khi việc nó chứng minh đã gộp | Ảnh cũ bị đọc như ảnh hiện tại là lỗi chủ dự án đã nêu. Cấm hẳn ảnh thì trái việc chủ dự án yêu cầu đẩy bằng chứng lên nhánh |
| QĐ-9 | Workflow chạy mỗi đêm trên GitHub Actions | Bật: `schedule` mỗi đêm và `workflow_dispatch`; bỏ qua khi `main` không có commit mới trong 24 giờ; `timeout-minutes: 30`. Lead báo thời lượng thật của lượt chạy tay; ước lượng vượt 1.000 phút mỗi tháng thì giảm còn 3 đêm mỗi tuần | `main` đã đỏ hai màn mà không ai biết. Lượt đêm là lưới duy nhất không dựa vào lời agent tự báo |
| KH-4 | `ActionGroup` kẹt dạng xếp chồng | Thêm vào lộ trình (bước 16): tái hiện trên `main` trước, còn lỗi thì sửa theo phân tích có sẵn | Lỗi đã biết, giao thức ở nhánh `review/cross-review` ghi nó đang có trên production; đã có cách sửa thử trên trang tái hiện. Lượt gộp này chưa kiểm lại |

## Điểm bổ sung cho kế hoạch sửa review chéo

Tìm ra khi kiểm kế hoạch đó với code ở `main` f08f58b8. Phiên thực thi đọc mục này cùng với nhiệm vụ tương ứng.

1. **NV 2 bước 6 (CODE-004).** Kế hoạch ghi `default-site.ts` đọc `app_metadata`. Hàm đọc `user_metadata.default_site` (`features/admin/domain/default-site.ts:9–10`). Kiểu cấu trúc thay cho `User` phải là phần `user_metadata`. Làm đúng theo chữ của kế hoạch thì `default-site.test.ts:7–14` đỏ; sửa chữ để khỏi mất một vòng.
2. **NV 4 bước 5 (CODE-002), câu điền lại.** Bảng `exam_results` có trigger `exam_results_frozen` (`BEFORE UPDATE`, migration `20261120103900…:14`); hàm của nó luôn `raise exception … '23514'` (`fc_exams_guard_result_frozen_trigger.sql`). Câu `UPDATE public.exam_results … SET trial` vì vậy lỗi ngay khi production có một lượt thử đã chấm. `pnpm test:db` không thấy lỗi này vì migration chạy trên DB rỗng.
   - Migration phải cho câu điền lại đi qua trigger đó, ví dụ `ALTER TABLE … DISABLE TRIGGER exam_results_frozen` rồi `ENABLE` lại trong cùng migration. Cách làm do phiên thực thi chốt theo skill `database-conventions`.
   - Test SQL của bước 3 tạo một lượt thử **đã chấm** rồi chạy đúng các câu điền lại, để lỗi này đỏ trước khi sửa.
   - `exam_results_owner` (`:16`) là `BEFORE INSERT` và dùng chung hàm với `exam_attempt_answers_owner`: sửa hàm là đủ, không cần dựng lại trigger này.
3. **NV 4 bước 9.** Thêm việc thứ ba cho chủ dự án: sau khi áp migration, sửa `version` theo `production.md` §1 bước 2 và chạy `scripts/migration-history.mjs --check` (xem "Phụ thuộc chéo").
4. **NV 6 (UI-C-007), chỗ cùng gốc.** `components/ui/alert-dialog.tsx:53` có cùng mẫu với `dialog.tsx:58`: căn giữa, không `max-h`, không vùng cuộn. `ConfirmDialog` dùng nó, và NV 13 thêm hai hộp hỏi lại nữa. Sửa cùng lượt, đo ở 360×640 và cỡ Rất lớn.
5. **NV 6 và NV 7, máy kiểm.** Đo mới trên `main`: `verify:screen --click` mở hộp Khoảng ôn ở 360×640 chỉ báo một lỗi lưới; route wizard `?write=true` ở 360×640 báo `clean` trong khi nút Trước nằm dưới khung nhìn. Không probe nào đo vị trí của hộp đang mở. Thêm một probe cho lượt có hộp mở: hộp `role=dialog` hoặc `alertdialog` phải nằm trọn trong khung nhìn. Kèm test âm; bật chặn theo luật ở `docs/runbooks/verify-screen.md:72`. Đây là bổ sung của bước gộp, không phải nội dung hai bên review đã chốt.
6. **NV 9–11 (UI-C-010, UI-A-008).** Sáu chỗ lệch này đã được ghi trên `main` từ 2026-12-11, sau gốc của review khoảng một giờ:
   - sổ lỗi `2026-12-11-guard-blocked-after-phone-only-scan` (FIXED bằng cách thu `row-misalign` về chặn ở điện thoại, cảnh báo từ 768);
   - luật phạm vi quét khi đổi chế độ probe ở `verify-screen.md:72`;
   - câu hỏi từng chờ ở `r2/README.md` §4, nay chốt ở KH-2.

   Hệ quả: phần quy trình của hai mục không ghi mục sổ lỗi mới; mục sổ lỗi của phần bố cục dẫn mục ở trên. `--final` không còn đo 768 và 1024, nên "mọi bề rộng của preset chuẩn" trong hướng sửa đã chốt giờ là 360 và 1440. Đo mới trên `main`: lựa chọn đề thi lệch 13 px ở 768–1440, ô tích phân loại lệch 26 px ở 768 và 13 px ở 1024–1440, vé lớp chỉ lệch ở 768 (22 px); bảng theo route ở mục "Số đo mới trên `main`" của file kết quả rà soát.

   Theo KH-2, NV 11 thêm một việc: sau khi sửa, quét `--final` toàn site một lần (`row-misalign` đo mọi hàng `data-slot` nên phạm vi là cả site). Hết cảnh báo P7 ở 1440 thì tách chế độ `wide` của `scripts/verify-screen-row-misalign.mjs` làm hai: từ 1280 px trở lên thì chặn, trên 600 và dưới 1280 thì vẫn cảnh báo (`deviceOf` hiện chỉ phân biệt điện thoại với phần còn lại). Kèm test cho cả hai khoảng. Sửa chú thích trong script, runbook và `r2/README.md` §4 cho khớp.
7. **NV 14 bước 1 (UI-A-007), chỗ cùng gốc.** Sổ đăng ký có 6 màn khai `state_na.connectivity: 'Online only…'` (`screens.yaml:1679`, `:1693`, `:2464`, `:2492`, `:2546`, `:2699`). Ngoài hai màn của mục, ba màn sau **đã có** nhánh ngoại tuyến trong code nhưng sổ vẫn khai N/A và không có state `…-OFFLINE`: `SCR-A-STORIES` (`use-admin-table.ts:17`), `SCR-A-STORY` (`admin-story-screen.tsx:26`), `SCR-A-STORY-CHAPTER` (`admin-chapter-screen.tsx:33`). Sửa sổ cho cả ba trong cùng bước; không đổi code. `SCR-A-IMAGE-MATCH` (`:1679`) là hộp thoại, giữ nguyên.
8. **NV 15 bước 2 (UI-C-005).** Lệnh đo dùng `--route /`. `/` là `HomeRedirect` (`routes/index.tsx`), chưa đăng nhập thì sang `/login`. Chip nằm ở `/study`: đo bằng `pnpm verify:screen --route /study --signed-in yes --seed library --final yes`, hoặc `pnpm verify:site --route /study --final yes` khi đã có bước 7.
9. **NV 0 và NV 23 (tiến độ).** Tiến độ của cả lộ trình ghi ở khối M26 của `wbs.md`. Không thêm dòng riêng vào khối M24. NV 0 bước 1 đổi theo KH-1: gộp PR #761.

Đã kiểm và khớp với `main`: bảng "Trạng thái 22 mục" (2 đã sửa, 20 còn), số dòng của các file, ID trong sổ đăng ký, các file test và helper mà kế hoạch gọi tên.

## Điểm đã sửa trong kế hoạch rà soát

- Sổ lỗi của NV 1, 2, 6 ghi `found_by: review`, không phải `agent`.
- NV 2: thêm ứng viên `recurrence_of` là `2026-12-11-home-hero-dead-space-under-short-slide`; ghi rõ thiếu hàng bộ thẻ đã có từ 1f133bae.
- NV 3: xét chặn kết nối ra ngoài theo cách của `t1/local-browser.cjs`; lệnh mới có test âm; phạm vi đo mặc định là route đã đổi. Bỏ câu cho rằng các nhánh sửa chỉ đo một seed: trên `main` chính dòng mặc định `--seed library` của `/study` cũng đỏ, nên lý do bỏ lọt còn phải điều tra.
- Bảng "Số đo gốc": thêm lượt `--final` toàn site trên `main` (149/153 sạch).
- NV 1, 4, 5, 8, 9: thêm ghi chú về chỗ đụng với kế hoạch review (như mục "Phụ thuộc chéo").
- Theo quyết định ở trên: NV 8 dùng nhánh backup thay cho bản lưu ngoài repo và đổi luật G5; NV 9 bỏ phần C khỏi lộ trình; NV 10 bỏ bước chờ chủ dự án xem hạn mức.
- NV 7: máy kiểm `scripts/unused-deps.mjs` từ tuỳ chọn thành việc phải làm, để 20 gói thừa không tái diễn.

## Chưa nằm trong kế hoạch nào

| Việc | Bằng chứng | Ghi chú |
|---|---|---|
| Cỡ chữ Rất lớn | Review đo ở 1f133bae: 0/153 dòng sạch. Đo mẫu 6 route trên `main`: 0/6 sạch, có tràn ngang thật ở 360, không chỉ sai thang lưới | Đã biết từ `r2/xl-findings.md`; WP-C chỉ sửa hộp thoại ở cỡ này. Câu hỏi về `/decks` ở cỡ này vẫn chờ chủ dự án |
| Bề rộng 768 và 1024 | Ngoài `--final` theo quyết định 2026-12-11. Đo mới: `/study` ở 768 đỏ vì luật 4 và vì khoảng cách không đều giữa các phần lặp, ngoài cảnh báo P7 | Chủ dự án đã bỏ hai bề rộng này khỏi lượt chuẩn |
| State không ai kiểm | 262 state `data` chưa có công thức đo; 473 state khai `verify: e2e` trong khi e2e tắt. `ST-C-SRS-INTERVALS-OPEN` (UI-C-007) và `ST-C-HOME-NEXT-REVIEW` (NV 2) đều thuộc nhóm sau | Mục "Để sau" của kế hoạch rà soát |
| Phần C của khung trang | Bảng soát desktop của NV 9 phần B là đầu vào | Chủ dự án chọn màn làm mẫu sau khi xem bảng (QĐ-8) |
| Phần cả hai chưa đo | PWA và service worker, giọng đọc, media thật, máy thật, PowerSync và R2 thật | — |
| Lượt review chéo `main` | Nhánh `review/cross-review` có giao thức cho một lượt review chéo `main` ở 71ca6458, cùng commit với đợt rà soát; trên remote chưa có kết quả | Khi chạy, đưa các mục của lộ trình này vào danh sách "đã biết" (mục 7 của giao thức đó) |
