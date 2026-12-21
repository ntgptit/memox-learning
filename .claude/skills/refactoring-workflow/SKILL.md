---
name: refactoring-workflow
description: >-
  Refactor an toàn trong MemoX (khi nào, từng bước nhỏ, tách commit, nợ kỹ thuật), kèm danh mục code smell, kỹ thuật refactor và design pattern cho TS/React. Dùng khi refactor, dọn code, tách hàm/module, gom trùng, thiết kế module.
---

# Quy trình refactor

Nguồn kiến thức: <https://refactoring.guru/refactoring> (viết lại theo lời của repo, kèm liên kết ở từng skill). Skill này (làm gì, khi nào, theo thứ tự nào) kèm ba tài liệu tham chiếu, chỉ đọc phần cần dùng: [`references/code-smells/`](references/code-smells/README.md) (nhận ra chỗ nào bẩn) → [`references/refactoring-techniques/`](references/refactoring-techniques/README.md) (sửa bằng kỹ thuật nào, từng bước ra sao) → [`references/design-patterns/`](references/design-patterns/README.md) (khi đích là một cấu trúc có tên, hoặc khi thiết kế module mới có vấn đề lặp lại).

## 1. Refactor là gì, và không phải là gì

Refactor = đổi **cấu trúc bên trong** để code sạch hơn mà **hành vi nhìn thấy từ ngoài không đổi**. Mục tiêu duy nhất là giảm nợ kỹ thuật. "Sạch" theo tiêu chí kiểm chứng được:

- Người khác đọc thấy rõ ý đồ: tên đúng nghĩa, không số ma thuật, không hàm/lớp phình.
- Không trùng lặp: mỗi thay đổi nghiệp vụ chỉ sửa một chỗ.
- Ít bộ phận chuyển động nhất có thể: ít file, ít lớp, ít tầng gián tiếp. Code là gánh nặng bảo trì, càng ngắn càng tốt.
- Mọi test đang có vẫn qua.

Không phải refactor: thêm tính năng, sửa lỗi, đổi UI, đổi schema/migration, đổi hành vi "tiện tay". Những việc đó đi kèm refactor được, nhưng **tách commit** (và tách mô tả trong báo cáo).

## 2. Khi nào refactor

| Tình huống | Làm gì |
|---|---|
| Lần thứ ba làm một việc giống nhau (Rule of Three) | Lần 1 cứ làm cho xong; lần 2 chấp nhận lặp; lần 3 dừng lại, tách phần chung |
| Sắp thêm tính năng vào code rối | Dọn trước, vừa đủ để thêm tính năng gọn; dọn cũng là cách hiểu code người khác |
| Đang sửa lỗi | Lỗi hay trú ở chỗ bẩn nhất; làm sạch vùng đó thì lỗi tự lộ ra. Ghi lỗi vào sổ lỗi theo luật repo |
| Đang review | Dịp cuối để dọn trước khi code vào nhánh; tốt nhất làm cùng tác giả |
| Không có yêu cầu và không đụng tới vùng đó | **Không** refactor. Thấy smell ngoài phạm vi thì báo lại, đừng sửa lan |

Không refactor khi: không có test hay cách kiểm chứng nào bảo vệ vùng đó (viết test đặc tả hành vi hiện tại trước, rồi mới đổi); code quá hỏng đến mức từng bước nhỏ không cứu được (cân nhắc viết lại phần đó, nhưng chỉ sau khi có test và đủ thời gian, và phải hỏi chủ dự án); sắp xoá chính đoạn code đó.

## 3. Checklist "refactor đúng cách"

1. **Code phải sạch hơn thật.** Nếu sau khi làm mà vẫn bẩn như cũ thì giờ đó bỏ đi. Nguyên nhân hay gặp: gộp nhiều refactor vào một bước lớn, hoặc code nát tới mức sửa chỗ nào cũng không đỡ.
2. **Không thêm chức năng mới** trong lúc refactor. Ít nhất tách commit riêng.
3. **Mọi test hiện có vẫn qua.** Test vỡ chỉ có hai lý do: (a) bạn làm sai, sửa lại code; (b) test quá sát chi tiết cài đặt (test hàm private, mock đúng thứ tự gọi). Với (b), sửa test theo hướng kiểm hành vi ở mức cao hơn (kiểu BDD), không ép code cũ giữ nguyên hình dạng.
4. **Từng bước nhỏ.** Mỗi bước làm code tốt hơn một chút và vẫn chạy được; chạy test sau mỗi bước. Gộp 3 refactor vào một lần sửa là cách nhanh nhất để mất kiểm soát.

## 4. Quy trình trong repo này

1. **Phạm vi:** xác định file và hành vi thực sự bị ảnh hưởng; đọc đủ ngữ cảnh, chạy `rg` tìm mọi nơi dùng. Không refactor lan rộng ngoài yêu cầu.
2. **Tra sổ lỗi** (skill `defect-log`): `PYTHONPATH=tools/defect-log python3 -m defect_log consult <file|thư mục>`; làm theo `prevention`.
3. **Nhận diện** bằng [`references/code-smells/`](references/code-smells/README.md): gọi tên smell cụ thể, không dọn theo cảm giác.
4. **Chọn kỹ thuật** bằng [`references/refactoring-techniques/`](references/refactoring-techniques/README.md); ưu tiên kỹ thuật nhỏ và đảo ngược được.
5. **Có lưới an toàn:** đã có test cạnh file chưa (`*.test.ts(x)` cạnh nguồn, `renderWithIntl` cho component)? Chưa có thì viết test đặc tả hành vi hiện tại trước.
6. **Làm từng bước nhỏ**, sau mỗi bước chạy test cạnh file: `pnpm --filter @studybloom/web exec vitest run <đường dẫn>`. Trong lúc làm cũng chạy `typecheck` và `lint` của `apps/web`.
7. **Giữ quy ước repo** (xem mục 5).
8. **Kiểm chứng và báo cáo:** nêu smell đã gặp, kỹ thuật đã dùng (kèm `file:dòng`), test đã chạy, và phần chưa chạy (gate/e2e để một lần trước merge, theo CLAUDE.md "Harness chạy lâu"). Phân loại diff (`git diff --name-only origin/main...HEAD`) để chọn bước kiểm tra, không chạy gate theo thói quen.
9. **Bắt được lỗi trong lúc dọn** (test đỏ do mình, hành vi lệch): ghi sổ lỗi cùng thay đổi.

## 5. Ràng buộc của repo khi refactor

- `domain/` là TypeScript thuần, không import React; business logic viết tường minh, không giấu trong UI/callback/helper mơ hồ.
- Hướng import, cỡ file ≤ 300 dòng logic (không tính comment, import, dòng trống), tên file, vị trí test: do `scripts/check-structure.mjs` kiểm trong `pnpm lint` (skill `folder-architecture`). Tách file/module phải qua máy kiểm; **không thêm vi phạm vào `structure-baseline.json` để cho qua**, baseline chỉ được co lại.
- Không tạo vòng import; feature khác chỉ import qua `@/features/<x>` (có `index.ts`).
- Không viết SQL trong TypeScript ở `features/` (dùng `data/sql/*.sql` + `statements.ts`).
- Không sửa migration đã áp; đổi routine thì sửa `schemas/` cùng migration mới. Không đổi bảng được đồng bộ mà không sửa cùng lúc publication, `sync-config.yaml`, `schema.ts`.
- Chuỗi hiển thị qua `useT()`; màu/spacing qua token. Refactor không phải cớ để đổi giao diện: đổi gì nhìn thấy được thì theo `DESIGN.md` và skill `ui`.
- Không thêm abstraction/dependency/pattern mới khi stack hiện tại giải quyết được. **Nhiều kỹ thuật trong kho hướng tới lớp/kế thừa; repo này dùng hàm, kiểu union và composition, nên dịch ý tưởng sang đó** (bảng ở [`references/refactoring-techniques/`](references/refactoring-techniques/README.md)). Giải pháp phải đơn giản hơn trước đó, không phức tạp hơn.

## 6. Nợ kỹ thuật

Nợ kỹ thuật là phần "lãi" bạn trả (chậm hơn, dễ lỗi hơn) cho mỗi lần đi tắt; để lâu lãi tăng tới mức không trả nổi. Nguyên nhân thường gặp, dùng để soi khi review: áp lực tiến độ; không ai thấy giá trị của refactor; module dính chặt nhau; thiếu test; thiếu tài liệu; kiến thức không chia sẻ trong nhóm; nhánh dài hạn chạy song song; hoãn refactor (code mới cứ dựa vào phần cũ nên chi phí dọn tăng dần); không ai kiểm tuân thủ quy ước; thiếu kỹ năng.

Cách dùng trong repo: thấy nợ nằm ngoài phạm vi thì **ghi lại** (báo cáo cuối hoặc ghi chú trong WBS/`docs/` hiện có), không tự trả dồn trong một thay đổi lớn. Trả dần, mỗi lần một món nhỏ gắn với việc đang làm.
