---
name: defect-log
description: >-
  Sổ lỗi MemoX (docs/defects/*.yaml): tra lỗi cũ trước khi sửa một khu vực; ghi mỗi lỗi bắt được (test/gate đỏ, review, người dùng báo sai, nháy, lệch, chậm).
---

# Sổ lỗi

Mục tiêu: lỗi đã bắt được một lần thì lần sau không ai (agent hay người) mắc lại, và có tài liệu để tra. Mỗi lỗi là **một file** `docs/defects/<YYYY-MM-DD>-<slug>.yaml` (nguồn). [`docs/_generated/defect-catalogue.md`](../../../docs/_generated/defect-catalogue.md) là bản đọc **sinh từ YAML, không sửa tay**. Công cụ: `tools/defect-log` (Python + PyYAML).

```bash
export PYTHONPATH=tools/defect-log
python3 -m defect_log consult <đường dẫn...> [--area <tên>] [--pattern <tên>]   # lỗi đã gặp ở đây + mọi mục cùng pattern ở khu vực khác, kèm công thức tìm chỗ tương tự
python3 -m defect_log search <từ khoá...>                    # mọi từ khoá phải có (không phân biệt hoa thường)
python3 -m defect_log list [--kind technical|business] [--found-by user] [--class <nhóm>] [--area <tên>] [--open] [--classes]
python3 -m defect_log new <slug> --kind technical --found-by user --area decks   # tạo khung, còn TODO thì check đỏ
python3 -m defect_log check --generated                      # kiểm mọi mục + bản đọc còn mới
python3 -m defect_log generate                               # sinh lại docs/_generated/defect-catalogue.md
python3 -m defect_log stale                                  # chỉ báo: file nêu trong mục không còn (không tự sửa)
python3 -m defect_log patterns                               # 16 pattern kỹ thuật + công thức tìm chỗ tương tự + số lần đã gặp
python3 -m defect_log followups                              # chỗ tương tự đã thấy nhưng chưa sửa (action follow_up)
python3 -m defect_log list --pattern <tên> | --legacy        # lọc theo pattern, hoặc mục còn thiếu phân tích v2
python3 -m defect_log legacy [--shrink]                      # danh sách mục cũ chưa có v2; --shrink gỡ mục đã đủ
```

## 1. Tra trước khi sửa

Trước khi sửa code ở một khu vực, chạy `consult` với các file hoặc thư mục sắp đụng (khu vực lấy từ `features/<tên>/` của đường dẫn; thêm `--area` cho phần không nằm trong feature, ví dụ `database`, `shell`). Đọc `prevention` của các mục hiện ra và làm theo. `consult` cũng in phần **pattern** của các mục tìm thấy kèm công thức tìm chỗ tương tự và mọi mục cùng pattern ở khu vực khác: bài học của một cơ chế áp cho cả app, không chỉ cho thư mục này. Nghĩ ra cơ chế mình sắp đụng (mặc định của router/trình duyệt, trạng thái thoáng qua, dependency effect, hợp đồng hai phía...) thì thêm `--pattern <tên>` (xem `patterns`). Với việc có từ khoá rõ (nháy, tràn, đồng bộ, đo hiệu năng...) chạy thêm `search`. Báo cáo cuối nêu "đã tra sổ lỗi: <n> mục liên quan" kèm ID đã áp dụng; không có mục nào thì ghi "không có".

## 2. Khi nào ghi

Ghi một mục khi lỗi đủ đáng để người sau tránh. Câu hỏi quyết định: **người sau có thể mắc lại, và bài học này có đổi cách làm không?**

| Ghi (bắt buộc) | Không ghi |
|---|---|
| Người dùng báo có gì sai, nháy, lệch, chậm, "sao lại...", kể cả khi điều tra ra không phải lỗi (`NOT_A_BUG`: ghi nguyên nhân ảnh hay số đo gây hiểu lầm) | Gõ nhầm tự sửa ngay trong lúc viết, không để lại dấu vết |
| Test, gate (typecheck, lint, build) hoặc review báo lỗi do chính thay đổi của bạn hoặc lộ ra lỗi cũ | Test đỏ vì fixture cần cập nhật theo thiết kế đã đổi có chủ đích |
| Bạn tự bắt được lỗi bằng đọc code, đo, chụp ảnh trước khi merge | Việc chưa làm hoặc ý tưởng cải tiến (ghi vào kế hoạch/WBS, không phải sổ lỗi) |
| Lỗi cách làm của agent: kiểm chứng sai hoặc thiếu, đo sai, báo xong khi chưa kiểm, dùng sai công cụ | |
| Hành vi trái luật nghiệp vụ, đặc tả hoặc quyết định của chủ dự án | |

Ghi trong **cùng thay đổi** với bản sửa (cùng nhánh, cùng PR). Trước khi tạo mục mới chạy `search`: nếu đã có mục cùng nguyên nhân thì **cập nhật mục đó** (thêm `files`, `refs`, `prevention`) thay vì tạo trùng. ID là tên file, ổn định, không đổi tên.

## 3. Phân loại

Hai trục độc lập (`kind`, `found_by`). Hai trường phân nhóm còn lại có vai trò khác nhau: `class` (danh sách cũ, cho việc duyệt/lọc catalogue theo loại hỏng) và `pattern` (v2, mục 3b: **cơ chế** gây lỗi, dùng để tìm chỗ tương tự; với mục v2 thì `pattern` là chuẩn khi tra và rà chỗ khác). **Không** thêm trục khác.

**Loại (`kind`):**
- `business`: hành vi trái luật nghiệp vụ, đặc tả hoặc quyết định đã chốt của chủ dự án. **Phải dẫn luật** ở `rules` (mã BR, mục của `docs/product/business-rules.md`, hoặc quyết định kèm ngày). Không dẫn được luật thì không phải `business`: nếu luật chưa có hoặc mơ hồ thì dùng nhóm `rule-gap`/`rule-ambiguity` và ghi cách luật được làm rõ.
- `technical`: mọi lỗi còn lại, gồm code, dữ liệu, hiệu năng, công cụ và cách làm/kiểm chứng của agent.

**Ai bắt được (`found_by`):** `agent` (tự đọc, đo, chụp, soát), `test` (unit/e2e đỏ), `gate` (typecheck, lint, build, CI), `review` (người hoặc agent khác), `user` (người dùng hoặc chủ dự án nhắn trong phiên). **"Lỗi do người dùng bắt được" là các mục `found_by: user`**, thuộc cả hai loại. Mục `user` bắt buộc có `reported` (nguyên văn lời người dùng, ngắn, không cắt nghĩa) và `escape` (vì sao mọi kiểm tra của ta bỏ lọt: đây là phần đáng giá nhất, từ đó ra `prevention` kiểu test hoặc guard).

**Nhóm lỗi (`class`):** danh sách đóng, xem `list --classes`. Chọn nhóm theo cái gì sai chứ không theo nơi nó xảy ra. Thiếu nhóm phù hợp mà lặp lại thì thêm vào `CLASSES` trong `tools/defect-log/defect_log/model.py` kèm nghĩa, không tự đặt từ mới trong mục.

**Mức (`severity`):** `critical` mất dữ liệu, sai điểm hoặc tiến độ, không dùng được; `major` hỏng một luồng hoặc người dùng thấy rõ; `minor` nhỏ, có đường vòng hoặc chỉ nội bộ.

**Trạng thái (`status`):** `OPEN`, `FIXED` (bắt buộc `root_cause` và `fix`), `WONT_FIX` hoặc `NOT_A_BUG` (bắt buộc `root_cause`: nói vì sao không đổi gì).

## 3b. Phân tích v2 (bắt buộc cho mục mới, `analysis_version: 2`)

Làm theo kiểu 5 Whys / 横展開 của quy trình Nhật: không chỉ ghi lỗi mà ghi **vì sao**, **thuộc dạng nào** và **đã tìm chỗ khác chưa**. Mục `FIXED` mới phải đủ:

| Trường | Nội dung |
|---|---|
| `direct_cause` | Nguyên nhân trực tiếp: dòng/cơ chế cụ thể làm triệu chứng xảy ra. |
| `why_chain` | Chuỗi "tại sao" ≥ 3 bậc, bậc cuối là nguyên nhân gốc về **quy trình/cấu trúc** (vì sao ta không chặn được), không dừng ở "quên". |
| `root_cause` | Nguyên nhân gốc, rút từ bậc cuối của chuỗi. |
| `pattern` | Một trong 16 pattern kỹ thuật (`patterns`): phân loại theo **cơ chế**, không theo màn. Mỗi pattern có công thức tìm chỗ tương tự. Không vừa pattern nào mà lặp lại thì thêm vào `PATTERNS` trong `model.py`, không tự đặt từ mới. |
| `escape` | Vì sao test/review/gate bỏ lọt (bắt buộc khi `found_by` là `user` hoặc `review`). |
| `regression` | デグレ確認: `risk` (none/low/medium/high), `affected` (sửa này chạm tới đâu), `verified` (đã kiểm gì); `ref` bắt buộc khi medium/high (test hoặc guard giữ cho khỏi thụt lùi). |
| `similar` | 横展開: `query` (lệnh `rg` hoặc phép đo đã chạy để tìm chỗ giống), `results[]` mỗi chỗ `{where, action: fixed|not_applicable|follow_up, note, ref?}`; `follow_up` bắt buộc `ref` (việc theo dõi); không có kết quả thì `note` giải thích vì sao. |

Quy trình: sau khi tìm ra nguyên nhân gốc, **chạy công thức `siblings` của pattern** (xem `patterns`) trên toàn app, ghi từng chỗ tìm thấy, sửa hoặc nêu lý do bỏ qua; rồi đánh giá `regression` trước khi báo xong. Ưu tiên một **guard ở mức pattern** (test quét toàn repo, như `horizontal-scroll.contract.test.ts` và `in-page-navigation-scroll.contract.test.ts`) hơn là sửa từng chỗ: sửa từng chỗ chỉ xoá một lỗi, guard xoá cả lớp lỗi. `followups` liệt kê chỗ tương tự đã thấy mà chưa sửa.

**Tái phát:** lỗi trùng pattern với một mục đã có guard nghĩa là guard thủng. Ghi `recurrence_of: <id mục trước>` (công cụ kiểm: mục đó có thật, cũ hơn, cùng pattern) và `escape` nói vì sao prevention của mục trước không chặn được; sửa guard cũ cho phủ cả lớp, không thêm một ca vào danh sách.

**Không điền cho đủ (công cụ chặn):** chỗ tương tự mà ghi "chưa xem/rà/kiểm/đo" không được đánh `not_applicable`, phải là `follow_up` có `ref` hoặc xem cho xong; `ref` của test/guard/regression phải là file có thật. Công cụ không chạy lại `query` hay chứng minh `why_chain` đúng: phần đó do người review kiểm.

**Mục cũ (legacy):** `tools/defect-log/legacy-entries.txt` từng chứa các mục tạo trước v2 và nay **rỗng** (đã bổ sung v2 cho cả 34 mục, 2026-11-25). Giữ file để không ai thêm mục thiếu v2 vào danh sách miễn: mục mới thiếu v2 làm `check` đỏ. `recurring_patterns` trong báo cáo là chỗ nhìn xem pattern nào đã lặp để ưu tiên thêm guard.

## 4. Viết một mục tốt

- **`title`**: bằng chữ người sau sẽ gõ khi tìm ("nút nháy khi đổi tab", không phải "fix hook").
- **`symptom`**: điều đã thấy, theo góc nhìn người dùng hoặc test.
- **`root_cause`**: nguyên nhân gốc, không lặp lại triệu chứng. "Coi đang tải là rỗng" là nguyên nhân; "nút đổi chữ" là triệu chứng.
- **`detection`**: bắt được thế nào (lệnh, ảnh, số đo), để người sau lặp lại được.
- **`prevention`**: danh sách `{type, what, ref?}`; `what` phải nói cụ thể điều gì chặn lỗi lặp lại. Ưu tiên `test` và `guard` (máy chặn) hơn `convention` và `process` (lời dặn). Khi thêm test hoặc guard thì ghi đường dẫn ở `ref`. Một mục chỉ có lời dặn chung chung như "cẩn thận hơn" là chưa xong.
- **`files`**: file đã sửa hoặc chứa lỗi (dùng cho `consult`). **`refs`**: `PR #n`, commit. **`tags`**: kebab-case, từ khoá tìm kiếm.
- Không đưa email, token, dữ liệu cá nhân hay log dài vào mục; trích đúng đoạn cần.

## 5. Quy trình

1. `new <slug> --kind … --found-by … --area …` rồi điền (mọi `TODO` phải hết), gồm phân tích v2 (mục 3b): nguyên nhân trực tiếp, why_chain, pattern, regression, similar kèm kết quả tìm thật.
2. `check --generated` rồi `generate`; commit **YAML và `docs/_generated/defect-catalogue.md` cùng nhau**. Không sửa tay file `.md`.
3. Báo cáo cuối nêu ID đã ghi hoặc cập nhật, và phần `prevention` kiểu test/guard đã thêm.
4. Diff chỉ gồm `docs/defects/` và bản sinh: không cần `pnpm gate` (xem phân loại diff ở CLAUDE.md). Sửa `tools/defect-log` thì chạy test của công cụ:
   `PYTHONPATH=tools/defect-log python3 -m unittest discover -s tools/defect-log/tests`.

## 6. Khi người dùng báo lỗi trong phiên

Ghi mục `found_by: user` **ngay khi bắt đầu điều tra** (khung `new`), điền dần: nguyên văn lời người dùng vào `reported` trước khi nó bị diễn giải lại. Nếu điều tra ra không phải lỗi sản phẩm thì để `NOT_A_BUG` và ghi nguyên nhân (ví dụ ảnh chụp `fullPage` làm thanh cố định lệch chỗ): lần sau agent không gửi lại cùng một bằng chứng gây hiểu lầm.

## 7. Hook Stop ép ghi sổ

`.claude/hooks/defect-log-stop.py` (đăng ký ở `.claude/settings.json`, chủ dự án 2026-11-25) **chặn kết thúc lượt** khi một lỗi bắt được trong lượt đó chưa vào sổ. Nó chỉ nhìn tin nhắn thật của người dùng (bỏ kết quả công cụ, thông báo tự động, khối `<system-reminder>` và nội dung dán), và chặn khi:

1. tin nhắn người dùng gần nhất có dấu hiệu báo lỗi (nháy, bị chắn, bị lệch, tràn chữ, "sao ... lại/mà/được", "không chụp", hiệu suất giảm, root cause...) mà chưa có mục **`found_by: user`** được ghi hoặc merge kể từ tin nhắn đó;
2. lượt này có commit `fix...` mà không có mục nào được ghi hoặc merge;
3. mục vừa ghi chưa qua `defect_log check --generated` (còn TODO của `new`, bản đọc cũ).

Lý do chặn nói rõ phải làm gì. **Hook đoán nhầm** (tin nhắn không phải báo lỗi, hoặc commit `fix` chỉ là sửa chính tả): thêm đúng một dòng vào tin nhắn cuối, `Sổ lỗi: không ghi — <lý do cụ thể, từ 10 ký tự>`; dòng đó thoả điều kiện 1 và 2 (không thoả điều kiện 3). Hook nhắc tối đa 2 lần cho mỗi tin nhắn rồi cho dừng, và mọi lỗi nội bộ của hook đều cho dừng, nên nó không bao giờ kẹt phiên.

Bộ nhận diện (`SIGNALS` trong hook) cố ý nhắm vào triệu chứng, không nhắm vào chữ "lỗi" trơ trọi (vì "ghi sổ lỗi" là một yêu cầu bình thường). Một báo lỗi mà hook bỏ sót là bài học bị mất: thêm mẫu vào `SIGNALS` kèm test trong `tools/defect-log/tests/test_stop_hook.py`. Test của hook chạy cùng bộ test của công cụ (mục 5).

