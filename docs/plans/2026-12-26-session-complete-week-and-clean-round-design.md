# Màn kết thúc phiên: dải tuần và lời ghi nhận "Không sai thẻ nào" — thiết kế

Ngày: 2026-12-26. Trạng thái: **chủ dự án duyệt 2026-12-26**, đã có code. Chủ dự án đồng ý hướng này sau khi xem các ý tưởng rút ra từ màn kết thúc bài của một app học ngôn ngữ khác. Chỉ lấy ý tưởng, không lấy hình, chữ hay tài nguyên của app đó.

## Mục tiêu

Người học xong phiên thấy ngay hai điều đang bị giấu: hôm nay đã được tính vào chuỗi, và vòng vừa rồi không sai thẻ nào.

Áp dụng cho `SCR-C-LEARN-COMPLETE` và `SCR-C-REVIEW-COMPLETE` (cùng component `SessionComplete`).

## Hành vi

1. **Dải tuần.** Vòng học làm hôm nay từ "chưa học" thành "đã học" thì màn kết thúc hiện bảy ô thứ Hai → Chủ nhật, ô hôm nay có dấu. Các vòng sau trong ngày giữ dòng chữ như hiện tại.
   - Dòng "Chuỗi N ngày liên tiếp · M phút" luôn còn; dải nằm ngay dưới nó.
   - Ô hôm nay phóng nhẹ một lần khi hiện (`motion-safe:animate-pop`). Bật giảm chuyển động thì hiện sẵn.
   - Dải chỉ để xem, không bấm được. Trình đọc màn hình đọc từng ngày như ở trang Hôm nay.
   - Chưa đọc xong dữ liệu chuỗi thì chưa hiện dải; lỗi đọc thì giữ dòng chữ, không báo lỗi.
2. **Không sai thẻ nào.** Vòng có ít nhất một thẻ được chấm và không thẻ nào sai thì hiện dòng "Không sai thẻ nào" kèm dấu đúng, màu `success`, dưới dòng chuỗi. Có thẻ sai thì khối "Cần chú ý" như hiện tại. Không có kết quả để xét thì không hiện gì. Bổ sung khi làm: phiên Học mới lưu lại không giữ cặp ghép sai và câu Điền thử lại, nên lỗi được theo dõi ngay khi trả lời (`study/domain/session-slip.ts`); lượt mở lại giữa chừng không hiện câu này.

```text
        Xong vòng ôn, 14 thẻ
   (lửa) Chuỗi 6 ngày liên tiếp · 4 phút
         ✓ Không sai thẻ nào
     T2  T3  T4  T5  T6  T7  CN
     ✓   ✓   ✓   ✓   ✓   ●   ○      ● = hôm nay, vừa được đánh dấu
        [ bậc thang hộp ôn ]
     [ Bắt đầu vòng mới ]  [ Xong ]
```

## Cách nhận biết vòng đầu tiên trong ngày

| Hướng | Được | Mất |
|---|---|---|
| **So trạng thái "hôm nay đã học" lúc mở vòng và lúc xong (chọn)** | Không đổi schema; đúng cho cả Học mới và Ôn tập; có tính ngày thi thử | Trả lời vài câu, thoát, rồi quay lại làm xong thì không hiện dải, vì lúc mở lại hôm nay đã là ngày học |
| Đếm phiên đã hoàn thành trong ngày | Đúng cả khi thoát giữa chừng | Vòng Ôn tập không được lưu thành phiên, nên phải thêm dữ liệu |
| Luôn hiện dải | Đơn giản nhất | Lặp lại ở mọi vòng, làm loãng ý nghĩa của ô vừa được đánh dấu |

"Học tiếp" và "Bắt đầu vòng mới" chạy trong cùng một màn, nên mốc so sánh phải lấy lại ở mỗi vòng. Mốc gắn với ngày: vòng bắt đầu trước nửa đêm và xong sau nửa đêm được xét theo ngày mới.

## Phần thay đổi

- `features/study/ui`: tách bảy ô của `today-progress-panel.tsx` thành một component dùng chung cho hai nơi; `session-complete.tsx` nhận thêm dữ liệu tuần và cờ không sai.
- `features/study/hooks/use-round-streak.ts` (thay `use-streak-days.ts`): trả thêm tuần và trạng thái hôm nay đã học (`readStudyStreak` đã có sẵn).
- `learn-complete.ts`, `learn-screen.tsx`, `review-content.tsx`, `review-screen.tsx`: truyền dữ liệu.
- `l10n/messages/study.ts`: một chuỗi mới cho vi, en, ko; nhãn ngày dùng lại chuỗi `today.week.*`.
- `docs/screens/screen-states.yaml`: đăng ký state trước khi viết code; `docs/product/business-rules.md`: ghi hai luật ở mục Hành vi.

Không đụng schema, đồng bộ, RPC hay cách tính chuỗi.

## Kiểm chứng

- Unit test: vòng đầu trong ngày, vòng thứ hai cùng màn, đã thi thử trước đó, qua nửa đêm, dữ liệu chưa sẵn sàng; không sai, có sai, bấm "Tôi quên", kết quả null.
- `pnpm verify:site` cho route Học và Ôn; ảnh 360 và 1440 px, sáng và tối, cỡ chữ Lớn.
- Nút chính ở 360×640: đo trước và sau. Nếu dải đẩy nút ra khỏi màn đầu thì thu gọn dải, không đẩy nút. Kết quả ở vòng đầu trong ngày (đáy nút chính; chưa có dải → có dải, PR #59 → sau khi giảm khoảng trống bậc thang): Ôn tập 531 → 618 → 526, Học mới 571 → 659 → 567, Ôn tập cỡ chữ Lớn 590 → 688 → 596, Học mới cỡ chữ Lớn chỉ đo sau cùng: 640. Bậc thang cao theo chồng thẻ cao nhất thật có; chồng cao trên bậc cao thì vẫn cao như trước.
- `pnpm gate` một lần ở commit cuối.

## Không làm

Không linh vật, pháo giấy, âm thanh, XP hay mục tiêu chuỗi. Không đổi cách bậc thang hộp ôn thể hiện thẻ (chủ dự án 2026-12-26 cho giảm khoảng trống phía trên bậc thang), không thêm trình tự hiện lần lượt (ý 3, xét sau). Không đổi màn kết quả bài thi.

## Quay lui

Hoàn tác commit. Không có dữ liệu mới nào được lưu.
