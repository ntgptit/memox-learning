# Sửa lỗi phát hiện khi nhập 48 đề TOPIK tự biên soạn (2026-12-03)

Nguồn: phiên nhập 48 đề (12 kỳ × TOPIK I/II × Nghe/Đọc) qua site admin ngày 2026-12-03. Spec do chủ dự án chốt qua hộp hỏi trong phiên.

## Quyết định của chủ dự án

| # | Lỗi | Quyết định |
|---|---|---|
| 1 | mp3 82 MB vượt giới hạn 70 MiB | Chỉ `audio/mpeg` lên 100 MiB; các loại audio khác giữ 20 MiB |
| 2 | Ghi chú phần Nghe luôn nói "mỗi câu có đoạn âm thanh riêng" | Hai câu theo kiểu audio của đề: một file cho cả phần / file theo nhóm hoặc câu |
| 3 | TOPIK I Đọc hiện Câu 1–40, đề giấy ghi 31–70 | Hiện số như đề giấy: phần thi có "số câu đầu" (TOPIK I Đọc = 31) |
| 4 | Câu dẫn bị khoá theo chữ kỳ 102 | Tách template theo đời đề: mỗi phần thi 2 đời (kỳ 35–64, kỳ 83–102), mỗi đời một blueprint; số đời là số lần đổi format |
| 5 | Kỳ lệch riêng (36 hỏi 남자, 35 khác câu, 도표/그래프…) | Đề được ghi đè câu dẫn của nhóm, có cách trở về câu dẫn template |
| 6 | `has_example` không tới client | `fc_exams_get_authoring` trả về; màn soạn luôn có bước <보기>; kiểm phát hành báo `example_missing` |
| 7 | TOPIK II Đọc 9~12 bị tách 9~10 / 11~12 | Một nhóm 9~12; template có kiểu nội dung theo từng câu (9–10 ảnh, 11–12 chữ) |
| 8 | Tên dạng đề "(paper)/(computer)" | Thống nhất PBT, IBT |
| 9 | Hai đề TOPIK II kỳ 102 dựng không theo template | Dựng lại theo template |
| 10 | Số đề lệch giữa /exams và trang dạng đề | Điều tra, sửa đúng lỗi |

## Thứ tự làm

1. Migration mp3 100 MiB (+ test SQL), áp DB, nhập audio đề 64 TOPIK II Nghe, phát hành.
2. Tên PBT/IBT: migration `exam_formats.name`, nhãn i18n của luồng tạo đề, test SQL.
3. `has_example`: get_authoring, check_exam (`example_missing`), Zod + màn soạn + i18n mã lỗi; test SQL + unit.
4. Ghi chú Nghe: snapshot `exam.audio_mode` (bản đã phát hành không sửa: trigger giữ bất biến; chúng được phát hành lại), client đọc, chọn câu i18n; unit test.
5. Số câu theo đề giấy: cột `exam_blueprint_sections.first_number`; đánh số lại theo phần (`first_number` + thứ tự trong phần) ở mọi chỗ đánh số; snapshot sections mang `first_number`; bản cũ (snapshot thiếu `first_number`) đánh số từ 1, không backfill vì bản đã phát hành bất biến; test SQL.
6. Kiểu nội dung theo câu: cột `exam_blueprint_groups.question_contents text[]`; check_exam, get_authoring, màn soạn; template TOPIK II Đọc gộp 9~12.
7. Câu dẫn ghi đè: `fc_exams_save_group` nhận câu dẫn khác template; get_authoring trả câu dẫn template; màn soạn cho sửa và nút trở về template.
8. Đời đề: blueprint đời 35–64 cho 4 phần thi (section, scale, band, template theo câu dẫn đời cũ); danh sách khung hiện tên đời; gán lại 48 đề bằng SQL (giữ nội dung đã nhập, nối nhóm sang template của đời, gộp TOPIK II Đọc 9~10 + 11~12, câu dẫn lệch thành câu dẫn riêng của đề; chủ dự án chọn 2026-12-03), phát hành lại. Gồm luôn việc 9.
9. Số đề lệch: điều tra và sửa.

Mỗi bước: tra sổ lỗi, test trước (SQL hoặc Vitest), sửa, kiểm nhanh; DB dùng chung nên migration được áp lên project thật sau khi `pnpm test:db` qua.

## Kết quả (2026-12-03)

Mọi bước đã xong; migration `20261203110000`–`20261203110900` đã áp lên project thật sau khi `pnpm test:db` qua.

- Bước 1: mp3 lên 100 MiB; audio đề 64 TOPIK II Nghe (86.182.046 byte) đã gắn, đề đã phát hành.
- Bước 8: 32 đề kỳ 35–64 chuyển sang blueprint đời 35–64, nhóm nối lại template của đời; 11 đề TOPIK II Đọc gộp 9~10 + 11~12 (44 câu). Câu dẫn riêng: TOPIK I Nghe 3 + 3, TOPIK II Đọc 13; phần khác 0. Hai đề TOPIK II kỳ 102 nối template theo vị trí. Phát hành lại cả 47 đề đã phát hành (bản 2). Luồng tạo đề có ô chọn "Đời đề" khi một phần thi có nhiều đời.
- Bước 9: server có 24/23 bản phát hành, không có bản thử. Trang dạng đề hiện 3/8 khi PowerSync đang đồng bộ và 24/23 sau khi xong: độ trễ đồng bộ, không phải lỗi đếm. Còn một chỗ hở: `fc_exams_list_formats` không lọc `not v.trial` (hiện chưa có bản thử nào); để việc sau.
