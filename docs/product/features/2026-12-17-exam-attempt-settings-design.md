# Cài đặt bài thi trước khi làm: thiết kế (2026-12-17)

Sửa luật của khu thi ([`topik-exam-client.md`](topik-exam-client.md)) theo quyết định của chủ dự án ngày 2026-12-17. Bối cảnh: một người học làm dở đề Đọc ở chế độ Thi thử, rời app, quay lại sau hạn và thấy lượt đã hết giờ, tưởng mất bài (sổ lỗi `2026-12-16-exam-mock-attempt-reported-lost-after-timer-expired`). Câu trả lời không mất, nhưng người học không biết trước Thi thử không dừng giờ, và Luyện tập không có lựa chọn "tính giờ như thi thật mà vẫn dừng được".

> **Sửa 2026-12-22 (chủ dự án):** "Phòng thi" đổi tên thành **Làm bài thi**, "Tính giờ như thi thật" thành **Tính giờ**. Bỏ công tắc "Nghe tối đa 2 lần"; âm thanh của bài thi phát liền một mạch, không đổi tốc độ. Luật hiện hành: TPK-CLI-50..54, TPK-CLI-59 ở [`topik-exam-client.md`](topik-exam-client.md).

## 1. Mục đích

Trước mỗi lần làm đề, người học tự chọn cách làm trong một bảng cài đặt: chế độ, phần làm, tính giờ hay không, kiểm tra từng câu hay không. Lựa chọn nhớ theo tài khoản; mỗi lần làm chỉ cần xem lại và bấm Bắt đầu. Chủ dự án: "đẩy phần trách nhiệm nghiệp vụ cho user, đỡ phải nghĩ nhiều".

**Thành công là:** người học thấy rõ chế độ nào dừng được giờ, chế độ nào không, ngay ở nút Bắt đầu; người bận (đi tàu xe…) luyện có giờ mà vẫn làm tiếp được sau.

**Không làm (ngoài phạm vi):**
- Không đổi Phòng thi (Thi thử hiện nay): đồng hồ server, hạn nộp, tự nộp khi hết giờ giữ nguyên (TPK-CLI-15, TPK-ATT-01).
- Không đổi bài giao của lớp và lượt thử của admin/giáo viên ngoài việc dùng chung bảng (xem §5).
- Không cho Luyện tập làm cả đề (giữ một phần, TPK-CLI-10).
- Không sửa lỗi tranh chấp đóng lượt quá hạn (`2026-12-16-exam-history-concurrent-expire-unique-result`), làm riêng.

**Thất bại dù chạy được:** Luyện tập có giờ mà rời app vẫn bị trừ giờ hoặc bị đóng lượt; lượt đang làm tự đổi cách chấm vì người học sửa cài đặt cho lần sau.

## 2. Luật mới

**Hai chế độ:**

| | Phòng thi (`mock`) | Luyện tập (`practice`) |
|---|---|---|
| Phạm vi | Cả đề hoặc một phần (như nay) | Một phần (như nay) |
| Đồng hồ | Đếm ngược tới `deadline_at`, không dừng, hết giờ tự nộp (như nay) | Theo công tắc "Tính giờ như thi thật" |
| Trả lời | Chọn là lưu, không phản hồi (như nay) | Theo công tắc "Kiểm tra từng câu" |
| Kết quả | Như nay | Như nay (không có cấp) |

**Công tắc của Luyện tập** (chỉ hiện khi chọn Luyện tập):

1. **Tính giờ như thi thật.**
   - Bật: đồng hồ đếm ngược từ thời lượng thật của phần (đọc từ phiên bản đề, không viết số vào code). Đồng hồ chỉ chạy khi màn làm bài đang hiện; rời app, tắt màn hình, tắt app thì dừng; mở lại thì chạy tiếp từ số còn lại, kể cả trên máy khác. Lượt không bao giờ tự hết hạn khi người học vắng mặt.
   - Tắt: không giới hạn thời gian, không có đồng hồ; thanh trên hiện nhãn "Không tính giờ".
   - **Hết giờ thì tự nộp** (công tắc con, chỉ hiện khi bật công tắc cha).
     - Bật: về 0 thì khoá nhập, nộp, sang kết quả (như Phòng thi, nhưng tính theo giờ đã làm, không theo giờ đồng hồ).
     - Tắt: về 0 thì báo "Hết giờ" một lần (cả cho trình đọc màn hình), đồng hồ chuyển sang đếm phần vượt (`+05:12`), người học làm tiếp và tự bấm nộp. Kết quả ghi có vượt giờ hay không và vượt bao lâu.
2. **Kiểm tra từng câu.**
   - Bật: như Luyện tập hiện nay (nút "Kiểm tra", khoá câu, đúng/sai, đáp án, lời giải, lời thoại ngay; TPK-PRC-01).
   - Tắt: chọn là lưu, đổi được tới khi nộp, không có nút "Kiểm tra"; đáp án, lời giải, lời thoại chỉ hiện sau khi nộp (TPK-ATT-02). Chấm như hiện nay: mọi câu đã trả lời đều được chấm khi nộp.

**Công tắc của Phòng thi:** "Nghe tối đa 2 lần" (đang có tên "Thi nghiêm", `STRICT_MOCK_AUDIO_PLAYS`), mặc định tắt. Phòng thi hiện một khung cảnh báo rõ thay dòng chữ nhỏ hiện nay: "Đồng hồ chạy liên tục, không dừng khi rời app, hết giờ tự nộp".

**Dùng chung hai chế độ:** âm thanh (tự phát, tốc độ) và tự chuyển câu.

**Chốt khi bắt đầu:** chế độ, phần, ba công tắc của Luyện tập và "Nghe tối đa 2 lần" được ghi vào lượt lúc bắt đầu và không đổi trong lượt; làm tiếp (trên máy này hay máy khác) dùng cài đặt đã ghi trên lượt, không dùng cài đặt hiện tại của tài khoản. Trong lúc làm, menu ⋮ chỉ đổi được âm thanh và tự chuyển câu (lưu theo tài khoản). Lượt Luyện tập đang dở từ trước khi có tính năng này coi như "không tính giờ, kiểm tra từng câu" (đúng hành vi cũ).

**Không có mặc định cho chế độ (chủ dự án 2026-12-17: "dù là lần đầu cũng nên để user tự quyết định"):** chế độ là hai thẻ chọn, tài khoản chưa có lựa chọn thì không thẻ nào được chọn sẵn, nút Bắt đầu chỉ bấm được khi đã chọn chế độ (dưới nút ghi "Chọn chế độ để bắt đầu"). **Sửa 2026-12-17 (chủ dự án: "Tao bảo mày làm cái toggle cho gọn"):** ba mục của Luyện tập là công tắc bật/tắt như tuỳ chọn phụ, không còn cặp nút Có | Không; chưa từng đặt thì tắt. Người học vẫn tự quyết vì bảng luôn hiện đủ công tắc trước khi bắt đầu.

**Nhớ theo tài khoản:** mọi lựa chọn của bảng lưu vào tuỳ chọn người dùng (đồng bộ, như `exam.audio_rate`) khi bấm Bắt đầu. Lần mở bảng sau điền sẵn lựa chọn lần trước, kể cả chế độ và phần làm gần nhất nếu đề có.

**Đề thi mở cả hai chế độ (chủ dự án 2026-12-17, sửa TPK-KIND-02):** Đề thi mở Phòng thi và Luyện tập; Đề luyện tập vẫn chỉ Luyện tập. Bài giao của lớp và lượt thử của admin/giáo viên vẫn theo loại đề. Lượt Luyện tập trên Đề thi không vào điểm cao nhất, xu hướng hay cấp của đề (như mọi lượt Luyện tập).

## 3. Bảng cài đặt (thay hộp Bắt đầu SCR-C-EXAM-START)

Bottom sheet trên điện thoại (hộp thoại trên màn rộng, theo `DESIGN.md`), mở từ các nút bắt đầu của trang đề như hiện nay. Đã thống nhất với chủ dự án qua phác thảo (bản cuối, sau khi bỏ mặc định):

```
Cài đặt bài thi                          ✕
TOPIK II 제96회 읽기 · 50 câu

[ Phòng thi ] [■ Luyện tập ]               chọn chế độ
Phần làm: ◉ Đọc · 50 câu · 70 phút  ○ Nghe …

Tính giờ như thi thật          [ Có ] [ Không ]
  Rời app thì đồng hồ dừng
  └ Hết giờ thì tự nộp         [ Có ] [ Không ]   chỉ hiện khi chọn Có ở trên
Kiểm tra từng câu              [ Có ] [ Không ]
  Xem đáp án, lời giải ngay

Âm thanh ▸ Tự phát · 1.0×
Tự chuyển câu                       [━○]

[    Bắt đầu luyện tập · 70 phút    ]      tóm tắt lựa chọn
```

- Lần đầu chưa có lựa chọn nào được chọn sẵn (§2). Một sheet làm hết: chế độ, phần, công tắc, nút Bắt đầu. Không thêm bước; bấm Bắt đầu chính là bước xác nhận. Phòng thi vẫn có xác nhận vì đồng hồ không dừng (TPK-CLI-10): khung cảnh báo nằm ngay trên nút, không mở thêm hộp thoại.
- Nhãn nút tóm tắt: "· 70 phút", "· Không tính giờ", Phòng thi "· 70 phút, không dừng".
- Chế độ hay phần mà đề không có (đề chỉ có Đọc, bài giao chỉ cho Phòng thi…) thì không hiện.
- Điều khiển dùng component có sẵn trong `components/ui` (Sheet/Dialog, ToggleGroup hoặc Tabs cho chế độ, RadioGroup cho phần, Switch cho ba mục của Luyện tập và tuỳ chọn phụ, gom trong một nhóm hàng cài đặt); xem component trước khi dùng (skill `ui`).

## 4. Dữ liệu

- **Lượt (`exam_attempts`)**: thêm cột cho cài đặt đã chốt và giờ đã làm của Luyện tập có giờ (giờ chạy thật, tính khi màn hiện). Luyện tập vẫn để `deadline_at` trống, nên mọi chỗ server và máy tự đóng lượt quá hạn không đụng tới Luyện tập. Đổi bảng được đồng bộ phải sửa cùng lúc: migration (cột + publication), `powersync/sync-config.yaml`, `apps/web/src/infrastructure/powersync/schema.ts` (`schema-parity.test.ts`), `fc_exams_save_attempt` (nhận và lưu; giờ đã làm chỉ tăng, như `deadline_at` hiện dùng `greatest`). Giờ đã làm ghi khi rời màn (cùng lúc lưu vị trí làm tiếp, `use-exam-resume.ts`) và định kỳ trong lúc làm, để tắt app đột ngột chỉ mất vài giây.
- **Tuỳ chọn người dùng**: thêm khoá `exam.*` trong `features/preferences/domain/preferences.ts` cho chế độ, công tắc và "Nghe tối đa 2 lần", "Tự chuyển câu". Bỏ `exam.practice_timer` (đồng hồ đếm lên của Luyện tập được thay bằng công tắc tính giờ) và `memox:exam-room-settings:v1` trong localStorage (đọc một lần để giữ lựa chọn cũ của máy rồi thôi dùng).
- **Kết quả**: Luyện tập có giờ ghi giới hạn và giờ đã làm để màn kết quả hiện "vượt giờ"; Phòng thi không đổi.

## 5. Ranh giới

- **Bài giao của lớp:** giữ luật hiện có (chế độ theo bài giao). Bảng hiện đúng chế độ bài giao cho phép.
- **Lượt thử của admin/giáo viên** (dùng chung hộp Bắt đầu, backend RPC): giữ hành vi hiện nay, bảng chỉ hiện chế độ và phần, không hiện công tắc Luyện tập.
- **Sổ đăng ký màn:** sửa SCR-C-EXAM-START (tên, kind sheet, state công tắc con) và state "Hết giờ, đang vượt" của SCR-C-EXAM-ATTEMPT trước khi viết code.
- **Đặc tả:** sửa `topik-exam-client.md` (bảng chế độ, TPK-CLI-10, TPK-CLI-15, thêm luật mới cho công tắc) trong cùng thay đổi.

## 6. Cách làm đã cân nhắc

1. **Thêm "dừng giờ khi rời app" cho Thi thử** (lùi `deadline_at` mỗi lần quay lại, dùng lại cơ chế `extendDeadline` khi chờ âm thanh): loại, vì Phòng thi phải giống thi thật, và server vẫn đóng lượt quá hạn khi người học vắng mặt lâu.
2. **Chỉ làm rõ cảnh báo, giữ Luyện tập như cũ:** loại, chủ dự án muốn Luyện tập có giờ như thật mà vẫn dừng được.
3. **Chọn (đã chốt, chủ dự án duyệt 2026-12-17):** hai chế độ; Luyện tập có công tắc tính giờ (giờ chạy thật, không hạn nộp), công tắc con hết giờ tự nộp, công tắc kiểm tra từng câu; tất cả trong một bảng cài đặt nhớ theo tài khoản. Công tắc con thay cho việc chốt cứng "hết giờ thì nộp hay làm tiếp": người học tự chọn.

## 7. Quyết định của agent (chủ dự án soát khi đọc)

- Nhãn chế độ mock đổi thành "Phòng thi" trên bảng cài đặt, màn làm bài và lịch sử; tên khu "Thi thử" (ô trang chủ, route) giữ nguyên.
- Lượt thử của admin/giáo viên không có công tắc mới.
- Lượt Luyện tập cũ đang dở chạy như "không tính giờ, kiểm tra từng câu".
- Sửa cài đặt trong lúc làm chỉ cho âm thanh và tự chuyển câu.

## 8. Để người làm tự quyết

Tên cột và kiểu dữ liệu (một cột JSON hay các cột riêng), chu kỳ ghi giờ đã làm, tên khoá tuỳ chọn, cách chia component của bảng, chuỗi i18n (đủ `vi`, `en`, `ko`; `ko` theo luật 합니다체 của `apps/web/src/AGENTS.md`).
