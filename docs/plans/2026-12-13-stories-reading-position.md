# Kế hoạch: nhớ chính xác chỗ đang đọc (M28)

> **Trạng thái: chủ dự án duyệt RP1–RP6 (Q28) 2026-12-13 ("Duyệt, làm 28.0"); 28.0–28.7 cài đặt xong 2026-12-13 (quyết định khi cài đặt: `stories.md` §14 I71–I77; AC-ST23 BLOCKED).** Chủ dự án yêu cầu 2026-12-13: "Chức năng ghi nhớ lại người dùng đang đọc đến đâu ở lần cuối cùng rất quan trọng đến trải nghiệm. Cần thiết kế để làm chuẩn xác." WBS: [`wbs.md`](wbs.md) mục 28. Nền: [`stories.md`](../product/features/stories.md) ST9, ST10, ST11, STY-12, STY-13, AC-ST03. Tham khảo cách làm của Wattpad (khảo sát cùng ngày): thanh tiến độ trong chương chạy theo cuộn, nút "Tiếp tục" ở trang chủ, thanh % dưới bìa trong Thư viện.

## 1. Mục tiêu

Mở lại truyện thì người đọc thấy **đúng dòng** đang đọc lần trước, ở **mọi máy** của mình, kể cả khi đã đọc offline, đóng app đột ngột, đổi cỡ chữ hay bật bản dịch. Không bản ghi cũ nào được đè lên chỗ đọc mới hơn.

Thước đo: dòng đầu tiên trên màn sau khi mở lại lệch **không quá một dòng** so với lúc rời đi, cùng cỡ màn và cỡ chữ. Khác cỡ màn hoặc cỡ chữ thì dòng chứa ký tự đã lưu nằm ở đầu vùng đọc.

## 2. Hiện trạng và lỗ hổng (đọc code 2026-12-13)

Cách làm hiện tại: `hooks/use-reading-tracker.ts` lấy **khối đầu tiên còn thấy** trên màn, ghi sau khi dừng cuộn 2 s và khi rời màn. Một dòng `user_story_progress` mỗi người mỗi truyện (`chapter_id`, `paragraph_id`, `ratio` = chỉ số khối / số khối). Mở lại thì `scrollIntoView({ block: 'start' })` tới khối đó.

| # | Lỗ hổng | Chứng cứ | Hậu quả |
|---|---|---|---|
| G1 | Neo chỉ tới **đầu khối**. Một khối dài tới 5 000 ký tự (STY-06) | `reading-position.ts` `advancePosition`, `resumeIndex` | Đọc giữa một đoạn dài, mở lại bị lùi về đầu đoạn, có khi vài màn hình |
| G2 | Khối đã cuộn lên một phần vẫn được chọn làm neo | `firstVisibleIndex`: khối có `bottom > 0` là neo | Lần nào mở lại cũng lùi một chút, đọc lại dòng đã đọc |
| G3 | Khối được cuộn tới nằm **dưới thanh dính** `StickyBar` | Không có `scroll-margin-top` trong `features/stories`, `scrollIntoView` không trừ chiều cao thanh | Dòng đầu bị che |
| G4 | Không ghi khi tab bị ẩn, trang bị đóng hay app vào nền | Không nghe `visibilitychange`, `pagehide`, Capacitor `App` `pause`; chỉ ghi khi unmount | Mất tới 2 s cuối; trên điện thoại vuốt tắt app là mất |
| G5 | Phục hồi chạy ngay khi khối được vẽ, trước khi font và ảnh tải xong | Ảnh online không giữ khung tỉ lệ (`reader-blocks.tsx`, chỉ khung offline có `aspect-16/10`); không chờ `document.fonts.ready` | Ảnh phía trên tải xong đẩy chữ xuống, chỗ đọc trôi |
| G6 | Router cũng tự phục hồi cuộn (`scrollRestoration: true`, `app/router.ts`) | Hai cơ chế cùng cuộn một trang | Bấm Back vào màn đọc có thể nhảy sai chỗ |
| G7 | Hai máy: máy mới chưa đồng bộ xong thì tạo dòng mới với **id khác**; server có `UNIQUE (user_id, story_id)` | `savePosition` ở `story-repository.ts` chèn khi không thấy dòng; connector `upsert` theo id | Lỗi 23505 bị coi là lỗi vĩnh viễn và bỏ (`isPermanentUploadError`): chỗ đọc của máy đó **mất hẳn**; máy có hai dòng cho một truyện. Cần test xác nhận (28.1) |
| G8 | Bản ghi offline cũ tải lên sau **đè** bản mới hơn của máy khác | Không trigger hay RPC nào so `updated_at` (STY-12 ghi "chỉ giữ bản mới nhất" nhưng server không kiểm) | Đọc chương 5 trên máy B, máy A có mạng lại kéo về chương 3 |
| G9 | `read_chapter_ids` bị **ghi đè**, không hợp nhất | Cùng đường `upsert` | Chương đã đọc trên máy này mất dấu "đã đọc" do máy kia |
| G10 | Mở chương là ghi ngay (`write()` lúc gắn) | `use-reading-tracker.ts` | Mở chương 2 để xem lại vài giây, "Đọc tiếp" đã chuyển từ chương 5 về chương 2 |
| G11 | Khối đang đọc bị admin xoá mềm (ST10): không còn trên máy, phục hồi rơi về `ratio` theo chỉ số khối | `resumeIndex` | ST10 đòi lùi về **đoạn còn lại gần nhất phía trước**; `ratio` theo chỉ số khối có thể nhảy xa |
| G12 | `ratio` tính theo số khối, không theo lượng chữ; thanh tiến độ trong màn đọc tính theo số chương | `ratioAt`, `reader-view.tsx` (`Progress` = chương / tổng chương) | % ở thẻ "Đọc tiếp" sai khi khối dài ngắn khác nhau; thanh trên màn đọc không nhúc nhích khi cuộn |
| G13 | Đổi cỡ chữ hay bật bản dịch làm chữ dài ra, chỗ đang đọc trôi khỏi màn | Không giữ neo khi bố cục đổi | Người đọc phải tìm lại dòng |

## 3. Quyết định (duyệt 2026-12-13, Q28)

| # | Đề xuất | Phương án đã loại |
|---|---|---|
| RP1 | **Neo theo ký tự:** lưu `chapter_id`, `paragraph_id`, `char_offset` (vị trí ký tự của dòng đầu tiên trong vùng đọc, tính trong chữ gốc của khối, không tính bản dịch), `paragraph_position` (thứ tự khối lúc lưu, để lùi khi khối bị xoá). Tìm ký tự bằng `caretPositionFromPoint` (có `caretRangeFromPoint` dự phòng); phục hồi bằng `Range.getBoundingClientRect()` | Lưu pixel `scrollY`: sai khi khác cỡ màn, cỡ chữ, bản dịch, nên không mang sang máy khác được |
| RP2 | **Chỗ đọc là chỗ đọc gần nhất, không phải chỗ xa nhất**, nhưng chỉ ghi khi người đọc **đọc thật**: đã tự cuộn, hoặc ở yên trên chương ít nhất 5 s. Mở một chương rồi thoát ngay thì không đổi "Đọc tiếp" | "Xa nhất": sai khi người đọc cố ý đọc lại từ đầu. Ghi ngay khi mở (hiện tại): G10 |
| RP3 | **Ghi tiến độ qua một RPC hợp nhất** `fc_stories_save_reading_position`. Connector đổi `PUT`/`PATCH` của `user_story_progress` thành lời gọi RPC. RPC khoá theo `(user_id, story_id)`, bỏ qua bản có `updated_at` cũ hơn bản trên server (chỉ phần chỗ đọc), **luôn hợp nhất** `read_chapter_ids`, kẹp `updated_at` ở tương lai về `now()`, kiểm chương và đoạn thuộc truyện. Client gộp các dòng trùng của một truyện (giữ bản mới nhất, hợp nhất chương đã đọc) | Id tất định `uuid v5(user, story)`: hết lỗi trùng nhưng không chặn bản cũ đè bản mới, và cần thêm thư viện. Trigger `BEFORE UPDATE` trên bảng: không xử lý được ca chèn trùng của máy mới |
| RP4 | **Một chỗ đọc mỗi truyện**, như hiện nay. Nhớ riêng từng chương để sau | Bảng vị trí theo chương: thêm bảng đồng bộ, thêm hàng đợi tải lên; lợi ích nhỏ so với chi phí |
| RP5 | **Ghi bền:** ghi bản đang chờ ngay khi `visibilitychange` sang `hidden`, khi `pagehide`, Capacitor `App` `pause`, khi đổi chương và rời route; ngoài ra vẫn chờ 2 s sau khi dừng cuộn (STY-12). Không ghi khi neo không đổi | Ghi mỗi lần cuộn: phình hàng đợi tải lên và số "thay đổi chờ" |
| RP6 | **Phục hồi có xác nhận:** mở lại giữa chương thì cuộn tới dòng đã lưu, tô nhẹ dòng đó trong chốc lát, hiện toast "Đọc tiếp từ chỗ bạn dừng" kèm nút "Đọc từ đầu chương". Màn đọc tự lo cuộn: tắt phục hồi cuộn của router cho route đọc | Hỏi trước khi cuộn: thêm một bước cho trường hợp phổ biến nhất |

Luật đã viết vào `stories.md` §4.2 ở 28.0, sửa STY-12, STY-13 theo RP1, RP2, RP5 (tóm tắt; bản đầy đủ ở `stories.md`):

- **STY-16** (RP1). Chỗ đọc gồm chương, đoạn, vị trí ký tự trong chữ gốc của đoạn và thứ tự đoạn lúc lưu. Mở lại thì đặt dòng chứa ký tự đó ở đầu vùng đọc, ngay dưới thanh trên. Đoạn đã bị xoá thì lùi về đoạn còn lại có thứ tự lớn nhất nhỏ hơn hoặc bằng thứ tự đã lưu (ST10).
- **STY-17** (RP3). Server giữ chỗ đọc có `updated_at` mới nhất và hợp nhất các chương đã đọc của mọi máy; chỗ đọc cũ tải lên muộn không đè chỗ mới.
- **STY-18** (RP2, RP5). Chỉ ghi khi đã đọc thật (tự cuộn hoặc ở trên chương ≥ 5 s). Ghi ngay khi trang bị ẩn, đóng, app vào nền, đổi chương.
- **STY-19** (RP6, G13). Giữ dòng đang đọc ở đầu màn khi đổi cỡ chữ, bật/tắt bản dịch, xoay máy, hay khi ảnh phía trên tải xong. Tỉ lệ đã đọc của chương tính theo số ký tự, không theo số khối.

## 4. Tiêu chí chấp nhận (nối tiếp AC-ST15)

- **AC-ST16.** Ở 360 px, đọc tới giữa một đoạn dài hơn ba màn hình, đóng tab ngay (không chờ 2 s), mở lại: dòng đầu vùng đọc lệch không quá một dòng và không bị thanh trên che.
- **AC-ST17.** Đang đọc giữa chương, đổi cỡ chữ, bật bản dịch, xoay ngang: dòng đang đọc vẫn ở đầu vùng đọc.
- **AC-ST18.** Có ảnh chưa tải phía trên chỗ đọc: sau khi ảnh tải xong, chỗ đọc không trôi.
- **AC-ST19.** Máy A offline đọc chương 3 lúc 10:00; máy B online đọc chương 5 lúc 10:05; A có mạng lại: chỗ đọc ở cả hai máy là chương 5; chương đã đọc là hợp của hai máy.
- **AC-ST20.** Máy mới đăng nhập, đọc truyện trước khi đồng bộ xong: chỗ đọc được lưu, không có lỗi tải lên, sau đồng bộ chỉ còn một dòng cho truyện đó.
- **AC-ST21.** Admin xoá đoạn đang được đọc: mở lại tới đoạn còn lại gần nhất phía trước.
- **AC-ST22.** Đang ở chương 5, mở chương 2 từ danh sách chương rồi thoát trong 3 s mà không cuộn: "Đọc tiếp" vẫn là chương 5 đúng dòng cũ.
- **AC-ST23.** Trên Android (Capacitor), đọc giữa chương, đưa app vào nền rồi buộc dừng app: mở lại đúng dòng.

## 5. Kiểm chứng

- Unit test (Vitest) cho phần thuần ở `domain/` (neo, lùi khi đoạn bị xoá, hợp nhất hai chỗ đọc, tỉ lệ theo ký tự, luật đọc thật).
- `pnpm test:db` cho RPC: bản cũ không đè, hợp nhất chương đã đọc, chèn trùng của máy mới, kẹp thời gian tương lai, RLS (không ghi chỗ đọc của người khác, AC-ST11).
- **E2E đang tắt**, nên AC-ST16..18 và AC-ST22 đo bằng script Playwright ngắn: cuộn tới một ký tự, tải lại, so dòng đầu, ở 360 và 1440 px. Script nằm cạnh kế hoạch. AC-ST23 chủ dự án thử trên máy thật (BLOCKED tới khi có máy).
- `pnpm verify:site --route /stories/$storyId/chapters/$chapterId --final yes` khi màn đọc đổi.

## 6. Rủi ro

| Rủi ro | Cách xử lý |
|---|---|
| Đồng hồ máy sai làm bản cũ thắng | Server kẹp `updated_at` tương lai về `now()`; chấp nhận sai lệch nhỏ giữa các máy |
| `caretPositionFromPoint` khác nhau giữa trình duyệt, WebView | Dùng hàm có sẵn, có dự phòng `caretRangeFromPoint`; không lấy được ký tự thì rơi về đầu khối (như hiện nay); script đo chạy trên Chromium và WebKit |
| Chữ của đoạn bị admin sửa làm lệch `char_offset` | Kẹp vào độ dài mới; lệch vài dòng trong một đoạn đã sửa là chấp nhận được |
| Bản dịch hiện giữa các dòng làm sai phép đo | Chỉ đo trong phần tử chữ gốc của khối; bỏ qua phần tử bản dịch |
| Đổi connector sang RPC ảnh hưởng hàng đợi tải lên chung | Chỉ đổi riêng bảng `user_story_progress` trong `upload-plan.ts`, có test ở `upload-plan.test.ts` và `supabase-connector.test.ts` |

## 7. RP7: nhớ chỗ đọc riêng từng chương (thay RP4, chủ dự án duyệt 2026-12-13)

Chủ dự án báo trên production (sổ lỗi `2026-12-12-reading-position-lost-when-switching-chapter`): "chương 2 đang đọc dở, quay sang chương 3, trạng thái của chương 2 lại quay về mới, chương 2 và chương 3 phải đang đọc mới đúng"; mở lại chương đã đọc 70 % thì về đầu chương. Nguyên nhân là RP4: một dòng mỗi truyện nên đọc thật ở chương khác là ghi đè. Chủ dự án chọn "cách nào tối ưu, dễ maintain thì thực hiện".

| # | Quyết định | Phương án đã loại |
|---|---|---|
| RP7 | Bảng đồng bộ `user_chapter_progress`: một dòng mỗi người mỗi chương (`chapter_id`, `paragraph_id`, `char_offset`, `paragraph_position`, `ratio`, `read_at`). Ghi qua RPC hợp nhất riêng `fc_stories_save_chapter_position` (khoá theo người + chương, `read_at` mới nhất thắng, kẹp thời gian tương lai), connector đổi `PUT`/`PATCH` của bảng thành lời gọi RPC như `user_story_progress`. `user_story_progress` giữ nguyên vai trò: chương đọc gần nhất ("Đọc tiếp") và chương đã đọc. Mở chương X: chỗ phục hồi là bản mới nhất (theo `read_at`) giữa dòng của X và chỗ đọc của truyện nếu nó đang ở X (dữ liệu trước RP7, bản sao `localStorage`). Danh sách chương: có dòng mà chưa đọc xong là "Đang đọc". Migration chép chỗ đọc hiện có của mỗi truyện thành dòng của chương nó trỏ | (a) Cột JSON chỗ đọc theo chương trong `user_story_progress`: gộp từng khoá JSON trong SQL khi nhiều máy cùng ghi, khó test. (b) Để `fc_stories_save_reading_position` ghi luôn dòng chương: connector đọc dòng truyện **lúc tải lên**, nên đọc chương 2 rồi chương 3 trước khi có mạng thì chỗ đọc chương 2 không bao giờ lên server |

Việc (WBS 28.8): migration bảng + publication + quyền đọc của PowerSync + chép dữ liệu cũ; RPC + `schemas/` + test SQL; `sync-config.yaml`, `schema-stories.ts`; `upload-plan.ts`, `supabase-connector.ts`; `story-repository.ts` ghi dòng chương cùng giao dịch với dòng truyện, đọc dòng chương theo truyện; `domain/` chọn chỗ phục hồi theo chương và trạng thái chương; `stories.md` sửa STY-12, STY-13, thêm AC-ST24. Việc của chủ dự án: triển khai `powersync/sync-config.yaml` (chưa triển khai thì dòng chương chỉ ở trên máy tới lần đồng bộ sau, phục hồi rơi về chỗ đọc của truyện như trước RP7).

- **AC-ST24.** Đọc chương 2 tới 70 %, mở chương 3 và đọc thật (cuộn hoặc ở ≥ 5 s), quay lại chương 2: mở đúng dòng cũ; danh sách chương hiện cả chương 2 và chương 3 là "Đang đọc"; "Đọc tiếp" là chương 3.
