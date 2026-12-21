# Hiệu năng harness test và gate local: nguyên nhân và đề xuất

Ngày đo: 2026-11-11, trên commit `0a9396f1` (main). Mục 1–6 là phân tích và đề xuất ban đầu (số liệu trước khi sửa); **mục 0 ghi những gì đã làm và số đo sau khi làm.**

**Môi trường đo:** container 4 vCPU, 15 GB RAM, Node 22.23, pnpm 12.18, Chromium có sẵn. Máy dev có số nhân khác thì số giây tuyệt đối sẽ khác, nhưng tỉ lệ giữa các bước và các nguyên nhân bên dưới vẫn đúng. Mỗi con số ghi "đo" là kết quả chạy thật; con số ghi "ước lượng" chưa được kiểm chứng.

## 2026-12-12: bước `registry-validate` (bước 26.14 của M26)

`ui_inventory validate` đỏ trên `main` nhiều ngày mà gate không thấy: unittest của `tools/ui-inventory` dựng sổ giả trong thư mục tạm, không đọc
`docs/screens` thật (sổ lỗi [`2026-12-12-registry-validate-red-on-main-unseen`](../defects/2026-12-12-registry-validate-red-on-main-unseen.yaml)).
Gate thêm vùng `registry` với một bước `python3 -m ui_inventory validate` (`scripts/gate.mjs`, `REGISTRY_INPUTS`). Vùng này đi kèm vùng sẵn có
của file khi file là thứ validate đọc: mọi file trong `apps/web/src` (kể cả test: sổ nêu file test ở `tests`), `docs/screens/*.yaml|json`,
`docs/implementation/wbs/tasks/*.yaml`, `docs/product/**` (đường dẫn sổ dẫn tới) và `tools/ui-inventory/**`.

Chọn vùng riêng, không gắn vào `tools:ui-inventory`: diff web chỉ cần `validate` (khoảng 3,6 s chạy riêng), không cần unittest của tool (24,6–27,3 s
trong gate). Không lọc theo tầng (`ui/`, `screens/`): `impl` của sổ nêu cả file `domain/`, `data/`, `hooks/` (đếm 2026-12-12: 52 file `hooks`,
33 `domain`, 23 `data` trong `impl`), xoá hay đổi tên chúng làm validate đỏ.

Đo trên 4 vCPU, `--jobs 3`, diff mẫu một file `features/decks/ui/deck-detail-view.tsx` (cộng một file tạm trong `scripts/` ở cả hai lần, nên có bước
`scripts`), `node scripts/gate.mjs --base HEAD --timings`:

| | Lần 1 | Lần 2 |
|---|---|---|
| Gate cũ (`origin/main`), wall | 32,8 s | 33,3 s |
| Gate mới, wall | 34,0 s | 32,2 s |
| Bước `registry-validate` trong gate mới | 5,4 s | 5,1 s |
| `validate` chạy riêng (3 lần) | 3,56 / 3,58 / 3,60 s | |

Bước chạy song song với typecheck, lint, unit và build, nên wall không đổi ngoài dao động giữa các lần chạy (±1 s).

## 2026-12-11: `gate --all` rồi `check` mất 4–5 phút; vòng phát triển phải dưới 1 phút

Chủ dự án báo lệnh `pnpm -s gate --all --keep-going` rồi `pnpm -s check` (Lead chạy sau mỗi lần gộp nhánh con vào rewrite/shadcn) mất 4–5 phút. Sổ lỗi:
[`2026-12-11-gate-all-and-check-take-4-minutes`](../defects/2026-12-11-gate-all-and-check-take-4-minutes.yaml). Đo trên rewrite/shadcn `67b46aed`, 4 vCPU.

| Lệnh | Trước | Sau |
|---|---|---|
| Kiểm đầy đủ: `gate --all` rồi `check` (trước), `gate --all` (sau) | 245,7 s (gate 134,5 + check 111,1) | 111,9 s, 548/548 file test xanh |
| Sau khi gộp 24.N5 (138 file đổi): `gate --base 35a072cd8^1` | 120,2 s, 243 test theo tên | 53,8 s, 127 test theo tên |
| Sửa một câu chữ và một component: `gate --base HEAD` | 190 file test (không đo giờ) | 13,1 s, 41 file test |
| Chỉ sửa một câu chữ: bước unit | 190 file test (không đo giờ) | 8,6 s, 41 file test; test khẳng định câu chữ đó vẫn đỏ đúng chỗ |

**Nguyên nhân (đo):**
1. Vitest chạy hai lần, chiếm 97% thời gian: `check` chạy lại toàn bộ unit (cùng typecheck, lint) mà bước unit của gate vừa chạy.
2. `--all` vẫn chọn unit theo diff so với main; trên nhánh tích hợp 593 commit (4275 file khác main) diff là cả nhánh: 381/548 file test.
3. Toàn bộ suite tự nó khoảng 95 s trên 4 vCPU (548 file, 191 file jsdom, mỗi file một worker mới; dựng môi trường 27–32%, import 23%).
4. File chuỗi i18n là hub: `tests/render.tsx` đưa cả `MESSAGES` cho `t()`, nên đổi một entry chạy khoảng 170/191 test giao diện.
5. Luật quy trình: skill agent-team bảo Lead chạy "vitest toàn bộ" sau mỗi lần gộp.

**Đã làm:** chọn test theo id chuỗi (`scripts/message-impact.mjs`); `gate --all` chạy toàn bộ unit một lần; một lần chạy Vitest thay ba;
compile cache của Node cho worker (`test.env` trong `apps/web/vite.config.ts`: project dom 94,1 s lạnh → 87,0 s ấm); luật mới ở AGENTS.md
(mục Kiểm chứng), skill agent-team và `tools/wbs-audit/LOOP.md`: trong lúc phát triển `pnpm gate --base <commit bắt đầu>`, sau gộp nhánh con
`--base HEAD^1`; không nối `pnpm check` sau gate; `pnpm gate --all` một lần trước khi gộp nhánh tích hợp vào `main`.

**Đã thử, không dùng** (`vitest doctor --project dom`, baseline 95,91 s): `pool: 'threads'` 96,56 s; `vmThreads`, `vmForks`, `happy-dom`,
`isolate: false` đều làm đỏ test (`isolate: false`: mock của file trước rò sang `admin-layout.test.tsx`). Toàn bộ suite dưới 60 s trên 4 vCPU
cần bỏ cô lập file jsdom: phải sửa mọi chỗ rò state giữa file trước, không phải đổi cấu hình.

**Độ toả còn lại là phụ thuộc thật:** 12 lần gộp gần nhất chọn 0–167 test; file kéo nhiều nhất là `shared/lib/utils.ts` (`cn`, 153),
`components/ui/button.tsx` (121), `alert.tsx` (79), schema PowerSync (55–57). Gộp đụng các file này mất quanh 1 phút.

**Việc sau (không nằm trên đường găng của vòng phát triển):**
- `tools/ui-inventory` 15,7 s: mỗi test nạp lại registry YAML bằng `yaml.safe_load` thuần Python (có libyaml); nạp một lần mỗi lớp và `CSafeLoader`.
- `test:db` 18–21 s: 4 test race chờ `pg_sleep(2)` lần lượt (khoảng 8–10 s).
- `changeReader` của `scripts/unit-affected.mjs`: hai lệnh git cho mỗi file đổi (khoảng 10 s khi diff 944 file, như so với main trên nhánh tích hợp).

Đo lại: `pnpm gate --base <ref> --timings <f>`; độ toả: `node scripts/unit-affected.mjs --base <ref> --list` (in id chuỗi đã đổi và file dùng chúng).

## 0. Trạng thái thực hiện (2026-11-11)

| # | Đề xuất | Trạng thái | Kết quả đo sau khi làm |
|---|---|---|---|
| 1 | Hai test dashboard | Xong. `openSignedIn` nhận `mocks`; `admin.spec.ts` bấm đúng nút "Tải lại" của dashboard và kiểm tra có lệnh gọi mới. Không thêm nút "Thử lại" cho trạng thái lỗi (thay đổi sản phẩm, chờ chủ dự án quyết) | 26,8 s và 23,5 s → 4,1 s và 1,4 s (chạy 4 worker) |
| 2 | `date-fns` theo subpath + luật oxlint | Xong | Luật bắt được import barrel (đã thử bằng file tạm) |
| 3 | Bỏ `check` riêng trước `gate` | Xong (AGENTS.md) | — |
| 4 | Project `node` chạy `isolate: false` | Xong | 20,6 s → 8–9,5 s; 5 lần chạy `--sequence.shuffle` đều xanh 128 file |
| 5 | Unit test trong gate theo diff | Xong: `scripts/unit-affected.mjs` (dùng `vitest related` thay cho `--changed` để tính cả file chưa commit theo cùng cách với `e2e:affected`) | Diff 2 file nguồn: 9 file test, 14,6 s, cộng 1,7 s cho 4 test luôn chạy |
| 6 | Luật riêng cho màn Cài đặt trong `app/shell` | Xong, nhưng **lợi ích nhỏ hơn đề xuất**: chạy lại lịch sử chỉ 1/49 commit đổi kế hoạch (26 → 25 lần chạy toàn bộ), vì 4 commit còn lại cũng đụng `shared/**`. `diagnostics-section.tsx` không còn tồn tại nên không có luật | Xem trái |
| 7 | Chia feature `decks` | **Làm một phần, hẹp hơn đề xuất.** 23/26 spec của `decks` đều đi qua danh sách → tạo bộ → trang bộ thẻ, nên không thể chia theo màn mà không chọn thiếu. Chỉ tách 5 file hộp thoại của menu (xuất CSV, học lại, sao chép, chuyển thẻ): 4–6 spec thay vì 26 | `pnpm test:scripts` có ca kiểm tra |
| 8a | `openSignedIn` nạp app một lần (`addInitScript`) | Xong | Cùng với 8b và #1: tổng thời gian test 621 s → 557 s |
| 8b | `seedCatalogue` một lượt `page.evaluate` | Xong | Xem trên |
| 8c | Gieo bộ thẻ bằng SQL thay cho tạo qua giao diện | **Chưa làm.** Đụng 23 spec; nên làm dần khi sửa tới từng spec | — |
| 9 | (2026-12-02) Gate luôn `git fetch origin main` trước khi chọn base; bỏ nhánh tích hợp cũ của M20 khỏi base | Xong: `fetchBases`/`findBase` trong `scripts/e2e-affected.mjs`, gate truyền base đã chọn cho bước unit | Ref `origin/main` cũ từng làm gate chọn nhánh tích hợp cũ và chạy toàn bộ unit (208,9 s) cho một diff sửa icon |
| 10 | (2026-12-02) Unit test chọn theo tên export thay cho theo file (`scripts/symbol-impact.mjs`) | Xong: export nào diff đổi → file import đúng tên đó (qua barrel, `export *`, đổi tên) → tới file test; chỗ không đọc được tên thì `vitest related` | Diff Batch 2 Brand Component (30 file): 33 → 13 file test; bước unit trong gate 84 s → 27,7 s, wall cả gate 84 s → 39 s |
| 11 | (2026-12-02) Cấu hình không còn chạy toàn bộ unit: `package.json`, lockfile, workspace, `vite.config`, `tsconfig`, `.env` (chủ dự án chốt: ít đổi, build bắt lỗi); `.github/` không chạy bước nào; fixture chỉ chạy test nhắc tên nó | Xong: bỏ `FULL_RUN` và `manifestAffectsTests` khỏi `scripts/unit-affected.mjs`; `areasOf` của `scripts/gate.mjs` bỏ `.github/` | 400 commit gần nhất: 23 + 41 lần đổi `package.json` (25 lần chỉ vì `test:scripts`), 42 lần lockfile, 15 lần `vite.config.ts` từng chạy toàn bộ (~220 s mỗi lần) |
| 12 | (2026-12-02) `workbench-check` chỉ chụp các mục diff có thể đổi (`scripts/workbench-select.mjs`); chờ theo điều kiện (font, ảnh, DOM yên 150 ms) thay chờ cố định 600 ms | Xong; `--all yes` chạy đủ, `--update-baseline yes` không kèm `--only` vẫn ghi đủ | Sửa `HubResumeCard`: 192 → 4 ảnh, khoảng 145 s → 18,5 s (kể cả build lại). Chạy đủ 192 ảnh: 126 s → 134 s, không nhanh hơn trên 4 vCPU vì 4 luồng đã dùng hết CPU (chờ trung vị 198 ms thay 600 ms nhưng không nằm trên đường găng); 192/192 ảnh khác 0 px so với baseline của cách chờ cũ |
| 9 | Tỉa 6 file test màn hình nặng | **Chưa làm.** Fake timer với `node:sqlite` có rủi ro treo test; lợi ích ước lượng 5–10 s | — |

Tổng hợp trên cùng máy đo:

| Bước | Trước | Sau |
|---|---:|---:|
| Vitest toàn bộ (`pnpm test`) | 98–103 s | 75–76 s |
| Unit test trong gate, PR không đụng cấu hình | 98–103 s | theo diff (mẫu 2 file: ~16 s) |
| E2E toàn bộ (mobile, gồm build) | 158–169 s | 152–153 s |
| Kiểm tra cho cả PR theo quy trình (`check` rồi `gate` trước đây, một lần `gate` bây giờ) | ~6 ph 15 s | ~3 ph 50 s khi chạy toàn bộ; ngắn hơn khi diff hẹp |

Lần chạy kiểm chứng: `pnpm check` xanh, `pnpm test:scripts` xanh, e2e dev đầy đủ 116 passed / 9 skipped. Chưa chạy `E2E_FULL=1` (desktop + theme tối) và `pnpm test:db`.

## M24: công cụ kiểm (WBS 24.1t, 2026-12-10)

Đo trên nhánh `rewrite/m24-1t-check-tools` (cắt từ `rewrite/shadcn` `bca20638`), container cloud 4 vCPU, clone nông; mọi route đang là màn giữ chỗ của M24. Diff mẫu: thêm một dòng chú thích vào `app/routing/placeholder-page.tsx` và `app/layout/app-layout.tsx` (chưa commit). Mỗi số là lần chạy thật (`date +%s%N` quanh lệnh); nhiều số là nhiều lần chạy.

| # | Mục | Trước | Sau |
|---|---|---:|---:|
| 1 | `pnpm gate`, diff mẫu | 25,0 s: base `origin/main`, 1455 file, vùng web + edge + scripts, đỏ (mục 2), 1698 dòng log | 7,4 s với `--base HEAD` (như sau khi merge vào `rewrite/shadcn`): 2 file, chỉ vùng web, xanh, 255 dòng. Tự chọn base trên nhánh này: base `origin/rewrite/shadcn`, 6 file (có commit `scripts/` của nhánh), 10,1 s |
| 1 | `node scripts/quick-check.mjs --tier 2`, diff mẫu | 27,2 s (143 file, đỏ) | 7,5 s (`--base HEAD`, 2 file); tự chọn base 10,2 s |
| 1 | `fetchBases` + `resolveBase` trong clone nông | 10,6 s mỗi lần (fetch `--depth=1` cắt lịch sử của nhánh gốc, phải deepen lại; trước bản sửa còn chọn nhầm `origin/main`, sổ lỗi `2026-12-10-gate-base-count-on-shallow-tip`) | 0,55–0,58 s + 0,02 s |
| 2 | `use-builder-site.test.ts` | đỏ ở mọi gate (đọc file màn đã xoá) | xanh; màn soạn đề viết lại ở 24.2 được kiểm lại |
| 3 | Build e2e (`VITE_E2E=1 vite build`) | 4,3 / 5,4 / 4,0 s, 178 dòng log | 2,4 / 2,2 / 2,2 s, 5 dòng (`disable` của VitePWA, `--logLevel warn`) |
| 3 | Build production (`vite build`) | 4,6 / 4,5 / 4,5 s | 4,2 / 4,5 / 5,3 s: `reportCompressedSize: false` không đổi thời gian đo được ở máy này |
| 3 | Log của `pnpm gate --base HEAD`, diff mẫu | 255 dòng, 7,4 s | 78 dòng, 7,9 / 8,6 s (thời gian trong dao động giữa các lần chạy) |
| 3 | `pnpm check:serve` | — | build đầu 2,2–2,4 s; lưu file đến khi `dist-e2e` mới: 0,9–1,1 s (3 lần), 2,7 s ở lần thử tay đầu tiên |
| 4 | `verify:screen` chưa đăng nhập (`/login`, bản đủ 6 ô) | 3,9 / 4,2 s | 2,8 / 3,0 / 3,4 s |
| 4 | `verify:screen` đăng nhập, không seed (`/decks`, 6 ô) | 5,8 / 5,9 s | 3,4 / 3,6 s |
| 4 | `verify:screen` đăng nhập, `--seed library` (`/decks`, bản đủ 10 ô = `--final yes`) | 14,4 / 16,2 s | 5,2 / 5,6 / 5,9 s |
| 4 | `verify:screen --loop yes`, cùng route và seed | (chưa có; bản đủ trước 14,4–16,2 s) | 2,5 / 2,8 / 2,5 s |
| 4c | Seed `library` (68 câu) | 756 ms (68 lần `execute`) | 168 ms (một `executeAll`) |
| 5 | Bộ SP một ca, một bề rộng, sáng (`run.mjs`) | s15 360: 11,0 / 10,4 s; s15 1440: 10,7 s; s16 360: 10,9 s; s16 1440: 9,9 s | s15 360: 2,6 / 2,6 s; s15 1440: 3,2 / 3,2 s; s16 360: 2,9 s (concept đo mới), 2,3 s (concept từ đệm) |
| 5d | Gắn `data-part` vào concept | — | 104 file × 360 và 1440: 208/208 ảnh giống từng pixel trước và sau |

Ghi chú:

- Mục 4: mọi ô đều đỏ ở "system glyphs" vì màn giữ chỗ chưa có font của 24.1 (đúng như mong đợi); thời gian không phụ thuộc kết quả. `.dark` đổi theo `emulateMedia` không cần tải lại (đã kiểm ở `/login` và `/decks`).
- Mục 5: màn thật chưa có `data-part` (24.2 đặt) nên mọi phần chỉ có ở concept; số đo ở trên gồm mở màn thật, seed, đo, chụp và cắt. Phía concept chạy song song với phía màn thật, nên đệm chỉ rút ngắn khi màn thật mở nhanh hơn concept.
- Lệnh đo lại: `pnpm gate --base HEAD`; `node scripts/quick-check.mjs --tier 2 --base HEAD`; `pnpm verify:screen --route /decks --signed-in yes --seed library [--loop yes]`; `node docs/process/ui-exemplars/client/tools/sp/run.mjs s15 360 light <out>`.

## M26 26.7: `pnpm verify:site` (2026-12-12)

Đo trên nhánh `m26/26-07-verify-site` (`main` `1a7185fb` + lệnh mới), container cloud 4 vCPU, không có `check:serve`: lệnh tự build e2e (hoặc dùng lại) và tự mở một preview. Thời gian là `date +%s` quanh lệnh; "đo" là dòng `verify:site: … in N s` (chỉ phần verify-screen). Hai hàng đầu đo trên `ef81504d` (chỉ có lệnh mới); hai hàng sau trên `bedbad62` (thêm proxy đóng và luật chuyển hướng, 3 route chỉ chuyển hướng đã `skip:`).

| Lệnh | Dòng | Nhóm cờ | Kết quả | Thời gian |
|---|---:|---:|---|---:|
| `pnpm verify:site --route /study --final yes` | 7 | 7 | 7/7 sạch, exit 0 | 110 s (đo 103,7 s; build e2e 3,3 s) |
| `pnpm verify:site --loop yes` (cả site, `--site all`) | 154 | 28 | 154/154 sạch, exit 0 | 384 s (đo 382,2 s; build dùng lại) |
| `pnpm verify:site --route /study --final yes` | 7 | 7 | 7/7 sạch, exit 0 | 99 s (đo 97,4 s; build dùng lại) |
| `pnpm verify:site --loop yes` | 151 | 28 | 151/151 sạch, exit 0 | 347 s (đo 344,5 s) |
| `pnpm verify:site --widths 360 --modes light --shots none` (data và empty, kiểm luật chuyển hướng) | 154 | 28 | 151/154: 3 route chỉ chuyển hướng đỏ, không dòng nào khác đổi | 355 s (đo 354,2 s) |

- Danh sách `ui_inventory routes --site all` có 154 dòng (98 route + 56 dòng công thức state), hơn 153 dòng của `f08f58b8`: một công thức mới của bước 26.8 (`ST-A-CONTENT-MEDIA-RULES-ERROR`). Sau luật chuyển hướng còn 151 (95 route): `/study/streak`, `/admin/content`, `/settings/reminders` được `skip:` (sổ lỗi `2026-12-12-verify-screen-clean-on-sign-in-redirect`).
- Mỗi nhóm cờ là một lượt `--routes` (một trình duyệt, một seed); 7 dòng của `/study` là 7 nhóm nên khoảng 15 s mỗi dòng ở `--final` (14 hàng: 360/1440 × sáng/tối × data/empty, 1920 tràn ngang). Toàn site `--final` chưa đo ở bước này (phạm vi: chỉ khi sửa `components/ui`, `shared/ui`, token, hay lượt mỗi đêm của NV 10).

## 1. Kết luận ngắn

Một lần `pnpm gate` khi e2e chạy toàn bộ mất khoảng **4 phút 35 giây**, trong đó hai bước chiếm 97%:

| Bước | Thời gian (đo) | Tỉ trọng |
|---|---:|---:|
| Vitest của `apps/web` (199 file, 1524 test) | 98–103 s | 37% |
| E2E dev (mobile, 116 test chạy, 4 worker), gồm build 8,5 s | 158–169 s | 60% |
| Typecheck (`tsc -b`) | 2,9 s | 1% |
| Lint (`oxlint`) | 0,6 s | <1% |
| `@memox/edge-functions` check | 1,9 s | <1% |
| `pnpm build` (tsc + vite build) | 7,2 s | (nằm trong e2e) |

Năm nguyên nhân chính, xếp theo mức ảnh hưởng:

1. **`e2e:affected` hiếm khi thu hẹp được phạm vi.** Chạy lại luật hiện tại trên 49 commit gần nhất của main: 26 commit (53%) chạy toàn bộ suite, 14 commit (29%) chạy 26–38/43 spec, chỉ 4 commit chạy ≤5 spec, 5 commit không chạy spec nào.
2. **Vitest chỉ dùng 36% thời gian để chạy test.** Phần còn lại là import module (33%), dựng jsdom (23%), setup (6%). Gate luôn chạy cả 199 file dù diff chỉ đụng vài file.
3. **E2E bị giới hạn bởi CPU, và mỗi test tự dựng lại mọi thứ.** 4 worker dùng 84% CPU của 4 nhân; giảm còn 2 worker thì mất 248 s. Cả suite tốn khoảng 530 giây-CPU, tức 4,5 giây-CPU mỗi test.
4. **Hai test dashboard admin chờ 21 giây vì bấm nhầm nút.** Đây vừa là lỗi hiệu năng vừa là lỗi đúng sai của test (mục 2.4).
5. **Quy trình chạy trùng.** AGENTS.md yêu cầu `pnpm check` trước commit cuối rồi `pnpm gate` trước merge; `gate` đã gồm `check`, nên Vitest chạy hai lần (thêm khoảng 100 s mỗi PR).

Những thứ **không** phải nguyên nhân (đã đo, không cần tối ưu): `pnpm install` 4,6 s, typecheck 2,9 s, lint 0,6 s, build 7,2 s, `test:scripts` 0,7 s, `git status` 0,08 s (dù `apk/` có 33.743 file).

## 2. Phân tích chi tiết

### 2.1 Vitest: 98–103 s, 290–300 giây-CPU

Dòng tổng kết của Vitest: `Duration 97.78s (tests 36%, import 33%, environment 23%, setup 6%, transform 2%)`.

| Quan sát (đo) | Số liệu |
|---|---|
| 71 file `*.test.tsx` (jsdom) | 93,2 s trên tổng 99,5 s thời gian file |
| 128 file `*.test.ts` (node) | 6,3 s thời gian test, nhưng chạy riêng project `node` mất 20,6 s (import 60%) |
| 6 file màn hình nặng nhất | 40,6 s: `deck-manage-screens` 12,7 s · `auto-play-screen` 8,2 s · `import-csv-screen` 7,0 s · `card-screens` 4,3 s · `deck-screens` 4,2 s · `review-screens` 4,2 s |
| Test đơn lẻ chậm nhất | `auto-play-screen` "switch repeating off" 4,07 s (chờ bằng timer thật: `setTimeout` 300/700 ms, `vi.waitFor` timeout 4000 ms) |
| Import nguội dưới Node | `date-fns` (barrel) 857 ms · `@base-ui/react` (barrel) 568 ms · `jsdom` 539 ms · `lucide-react` 155 ms |
| `date-fns/format` (subpath) | 78 ms |

Nguyên nhân:

- **Mỗi file test chạy cô lập** (mặc định của Vitest), nên mỗi file trả lại chi phí import toàn bộ đồ thị module và, với `.tsx`, chi phí dựng jsdom.
- **Import barrel `date-fns`** ở 3 file (`shared/lib/dates.ts`, `features/stats/domain/daily-series.ts`, `features/stats/data/stats-reader.ts`). `shared/lib/dates.ts` nằm trong đồ thị của hầu hết màn hình, nên gần như mọi file test trả 0,8 s này. **Thử nghiệm đã chạy:** đổi 3 file sang `date-fns/format`, `date-fns/addDays`, `date-fns/parseISO` thì cả suite còn **79,7 s** (từ 97,8 s, giảm 18%), 199 file vẫn xanh; phần import giảm từ 33% xuống 21%. Thay đổi đã được hoàn nguyên. `@base-ui/react` đã dùng subpath ở cả 12 file, không cần sửa.
- **Project `node` không cần cô lập:** chạy `--project node --no-isolate` còn **10,5 s** (từ 20,6 s), 128 file vẫn xanh.
- **Gate không lọc theo diff:** `vitest run --changed HEAD~1` cho commit gần nhất (3 file đổi) chạy 5 file test trong **15 s** thay vì 100 s.
- Đổi pool sang `threads` chỉ giảm 6% (91,4 s), không đáng đổi.

### 2.2 E2E: lựa chọn spec quá rộng

Kết quả chạy lại `selectSpecs` với `affected.json` hiện tại trên 49 commit gần nhất:

| Kế hoạch | Số commit | Lý do chính |
|---|---:|---|
| Chạy toàn bộ | 26 | `src/shared/**` 7 · `src/app/shell/**` 7 · `app/routing` 2 · `app/providers` 2 · `package.json` 2 · còn lại mỗi loại 1 |
| 26–38/43 spec | 14 | feature `decks` kéo theo 26 spec |
| 2–5/43 spec | 4 | thay đổi chỉ trong admin |
| Không spec nào | 5 | docs, cấu hình |

Tỉ trọng thời gian test của từng feature trong suite (đo từ báo cáo JSON của Playwright):

| Feature | Số spec | % thời gian suite |
|---|---:|---:|
| `decks` | 26 | 60% |
| `study` | 10 | 24% |
| `admin` | 2 | 19% |
| `srs` | 7 | 16% |
| `cards` | 8 | 14% |
| `settings` | 4 | 11% |
| các feature khác | 1–4 | 1–9% mỗi feature |

Hai điểm cụ thể:

- **`app/shell/**` chứa màn hình của Cài đặt.** 5 trong 7 lần chạy toàn bộ vì `app/shell` là do `section-screens.tsx` (4 lần) và `diagnostics-section.tsx` (1 lần), tức màn Cài đặt chứ không phải khung app. Nếu hai file này có luật riêng trỏ tới `settings`/`preferences`/`logging`, 5 commit đó chỉ chạy khoảng 5 spec.
- **Feature `decks` là một khối.** Sửa một dòng trong danh sách bộ thẻ vẫn chạy cả `deck-detail-layout`, `csv-import`, `excel-hierarchy`, `a11y-learner`, `a11y-editor`. Mọi thứ trong `features/decks/` ánh xạ tới cùng 26 spec.

### 2.3 E2E: chi phí cố định của mỗi test

| Quan sát | Số liệu |
|---|---|
| 4 worker | 158 s, CPU bận 83,7% (đo) |
| 2 worker | 248 s, CPU bận 55,7% (đo) |
| Tổng thời gian test cộng dồn | 620 s cho 116 test, trung bình 5,35 s/test |
| Cùng test chạy 1 worker so với 4 worker | `a11y-admin` (8 test, trừ dashboard): 17,9 s so với 32 s · `signed-in`: 7,3 s so với 15,5 s. Tranh CPU làm mỗi test chậm khoảng 2 lần |
| `openSignedIn` | 83 lần gọi; mỗi lần nạp app hai lần (`/ui-kit` để ghi `localStorage`, rồi trang đích): 0,67 s khi chạy đơn (đo) |
| `seedCatalogue` | 46 lần gọi; 14 lượt `page.evaluate` nối tiếp: 0,40 s khi chạy đơn (đo) |
| Tạo bộ thẻ qua giao diện (`createDeckWithCards`/`createEmptyDeck`) | 34 lần gọi trong 23 spec; chưa đo riêng |

Suite đã chạm trần CPU ở 4 nhân, nên tăng `workers` không giúp gì; muốn nhanh hơn phải giảm số test chạy (mục 2.2) hoặc giảm việc mỗi test phải làm (bảng này). Máy nhiều nhân hơn thì nhanh gần tuyến tính.

### 2.4 Hai test dashboard admin chờ 21 giây và bấm nhầm nút

`e2e/a11y-admin.spec.ts:10` và `e2e/admin.spec.ts:73` mất 22,9 s và 22,6 s khi chạy một mình; các test cùng file mất 1–4 s.

Diễn biến (đo bằng `DEBUG=pw:api` và log request):

1. `openSignedIn(page, '/admin')` cắt backend rồi mở trang. Lệnh gọi `admin_dashboard_stats` đầu tiên bị huỷ ở giây 0,58, dashboard vào trạng thái lỗi.
2. `mockDashboard` được đăng ký **sau** đó, rồi test bấm nút tên "Tải lại".
3. Trạng thái lỗi của dashboard **không có nút nào** (`dashboard-screen.tsx:68` chỉ hiện đoạn `role="alert"`); nút "Tải lại" của dashboard chỉ có ở trạng thái `ready`.
4. Playwright chờ. PowerSync thử kết nối lại mỗi 5 s. Đến giây ~21, `sync-watchdog` hiện toast "đồng bộ bị kẹt" có nút cũng tên "Tải lại" (`sync.stuck.reload`), gọi `window.location.reload()`.
5. Test bấm nút của toast, trang nạp lại, lần này mock đã có nên dashboard hiện số.

Hệ quả: 42 giây thời gian worker bị bỏ phí mỗi lần chạy; hai file admin không thể xong dưới 23 s; và nút "Tải lại" của chính dashboard **chưa được test nào bấm**. Nếu thời điểm hiện toast vượt quá timeout 30 s của test, hai test này sẽ đỏ mà không liên quan gì tới dashboard.

### 2.5 Quy trình

- AGENTS.md: "`pnpm check` … chạy một lần trước commit cuối của PR" và "trước khi merge PR phải chạy gate … `pnpm gate` (= `pnpm check` + `pnpm e2e:affected`)". Làm đúng cả hai là chạy Vitest hai lần trên cùng một commit.
- `tsc -b` chạy trong `check` rồi chạy lại trong `pnpm build` của web server Playwright: 3 s, không đáng xử lý.

## 3. Bảng đề xuất

Thứ tự là thứ tự nên làm. "Lợi ích" tính trên máy đo 4 nhân.

| # | Đề xuất | Giải quyết | Lợi ích | Công sức | Rủi ro và cách giữ an toàn | Kiểm chứng sau khi làm |
|---|---|---|---|---|---|---|
| 1 | Sửa hai test dashboard: đăng ký mock **trước** khi mở trang (thêm tuỳ chọn cho `openSignedIn` nhận hàm đăng ký route chạy sau bước cắt backend và trước `goto`), rồi bấm đúng nút "Tải lại" của dashboard để kiểm tra việc tải lại | 2.4 | **Đo:** −42 s thời gian worker (khoảng −10 s wall khi chạy toàn bộ); PR chỉ đụng admin: 2 spec từ ~60 s xuống ~20 s. Bỏ được một nguồn flaky | Nhỏ (2 spec + `support.ts`) | Sửa `support.ts` ngoài phạm vi một helper sẽ làm `e2e:affected` chạy toàn bộ một lần. Nên cân nhắc thêm nút "Thử lại" cho trạng thái lỗi của dashboard (thay đổi sản phẩm, cần chủ dự án quyết) | Hai test xong dưới 5 s khi chạy 1 worker; `DEBUG=pw:api` cho thấy nút được bấm là `data-slot="button"` của dashboard, không phải toast |
| 2 | Đổi 3 import `from 'date-fns'` sang subpath (`date-fns/format`, `date-fns/addDays`, `date-fns/parseISO`); thêm luật `no-restricted-imports` của oxlint cho barrel `date-fns` để không tái phát | 2.1 | **Đo:** Vitest 97,8 s → 79,7 s (−18%) | Rất nhỏ (3 file + 1 luật lint) | Không đổi hành vi. Bundle sản phẩm không đổi (Rolldown đã tree-shake). Rollback: hoàn nguyên 3 dòng import | `pnpm --filter @memox/web test` dưới 82 s; dòng Duration có import ≤ 22% |
| 3 | Bỏ chạy trùng trong quy trình: sửa AGENTS.md thành "trong lúc sửa chạy test cạnh file; trước merge chạy **một** lần `pnpm gate`", bỏ yêu cầu `pnpm check` riêng trước commit cuối | 2.5 | **Đo:** −100 s mỗi PR | Rất nhỏ (tài liệu) | Không có: `gate` đã gồm `check` | Đọc lại AGENTS.md; không còn hai chỗ yêu cầu `check` trên cùng commit |
| 4 | Project `node` của Vitest chạy `isolate: false` | 2.1 | **Đo:** project node 20,6 s → 10,5 s; ước lượng cả suite giảm thêm 5–8 s wall | Rất nhỏ (1 dòng `vite.config.ts`) | Test `.ts` có `vi.mock` hoặc state cấp module có thể rò sang file khác. Lần thử đã xanh cả 128 file, nhưng cần chạy lặp 3–5 lần với `--sequence.shuffle` trước khi chốt. Rollback: xoá dòng cấu hình | 5 lần chạy liên tiếp `vitest run --project node --sequence.shuffle` đều xanh |
| 5 | Gate chạy Vitest theo diff: `vitest run --changed origin/main` trong `pnpm gate`; tự chạy đủ khi diff đụng `vite.config.ts`, `tests/setup.ts`, `package.json`, lockfile. Chạy đủ vẫn có ở CI tay và trước phát hành | 2.1 | **Đo trên một PR mẫu (3 file):** 100 s → 15 s. PR đụng `shared/` vẫn chạy gần đủ vì `--changed` đi theo đồ thị import | Nhỏ (script gate; có thể đặt cạnh `e2e-affected.mjs`) | `--changed` chỉ thấy phụ thuộc qua `import`. File đọc lúc chạy (ví dụ test đọc file bằng `fs`: `design-token-guard.test.ts`, `packaged-sql.test.ts`, `schema-parity.test.ts`) phải nằm trong danh sách "luôn chạy". Rollback: bỏ cờ | So kết quả `--changed` với chạy đủ trên 10 commit gần nhất: không có test nào đỏ ở chạy đủ mà bị `--changed` bỏ qua |
| 6 | Thu hẹp `affected.json`, phần rẻ: thêm luật `paths` cho `app/shell/section-screens.tsx` và `app/shell/diagnostics-section.tsx` (→ `settings`, `preferences`, `logging`) đặt trước luật `runAll` của `app/shell/**`; về lâu dài chuyển hai file này sang `features/settings/screens` cho đúng cấu trúc | 2.2 | **Đo bằng chạy lại lịch sử:** 5/49 commit chuyển từ toàn bộ (43 spec) xuống khoảng 5 spec (~11% thời gian suite) | Nhỏ (JSON + test của script; script cần cho `paths` thắng `runAll` với file được liệt kê đích danh) | Chọn thiếu spec. Giữ an toàn: `pnpm test:scripts` có ca cho luật mới; CI tay và `E2E_FULL=1` vẫn chạy đủ | `pnpm e2e:affected --list --base <commit cha>` trên 5 commit đó in ra ≤ 6 spec |
| 7 | Chia feature `decks` trong `affected.json` theo màn: `screens/deck-list*`, `screens/deck-detail*`, `screens/deck-manage*`, `components/…` → nhóm spec tương ứng; `domain/` và `data/` của `decks` vẫn chạy cả 26 spec | 2.2 | Ước lượng: 14/49 commit đang chạy 26–38 spec; phần chỉ đụng một màn (khoảng một nửa) giảm còn 8–12 spec, tức −40 đến −60 s mỗi lần | Vừa (cần đọc từng spec để gán đúng màn) | Chọn thiếu khi một component dùng ở nhiều màn. Giữ an toàn: file không khớp luật con nào thì rơi về cả 26 spec như hiện nay | Chạy lại script lịch sử (mục 4): số spec trung bình của nhóm "một phần" giảm; không commit nào có spec đỏ bị bỏ qua |
| 8 | Giảm chi phí dựng mỗi test e2e: (a) `openSignedIn` ghi phiên bằng `context.addInitScript` hoặc `storageState` để chỉ nạp app một lần; (b) `seedCatalogue` gộp 14 câu vào một `page.evaluate`; (c) thêm helper gieo bộ thẻ và thẻ bằng SQL (`localSql`) cho các spec mà việc tạo bộ không phải đối tượng kiểm tra, giữ luồng tạo qua giao diện ở `study-loop`, `deck-management`, `ui-kit` | 2.3 | (a)+(b) **đo khi chạy đơn:** khoảng −0,5 s × 83 test. (c) ước lượng, chưa đo: 34 lần tạo qua giao diện, mỗi lần vài giây | Vừa đến lớn (c đụng 23 spec; làm dần theo từng spec khi sửa tới) | (a) phải giữ nguyên hành vi skip khi build thiếu env. (c) dữ liệu gieo bằng SQL có thể lệch với dữ liệu app tự tạo: helper nên dùng cùng cột và giá trị mặc định như repository, và có một spec so hai đường | Tổng `sum dur` trong báo cáo JSON của Playwright giảm; các spec đã chuyển vẫn xanh ở `E2E_FULL=1` |
| 9 | Tỉa 6 file test màn hình nặng nhất (40,6 s): thay timer thật trong `auto-play-screen.test.tsx` bằng fake timer; tách `deck-manage-screens.test.tsx` (32 test, 12,7 s) thành 2–3 file để 4 worker chia đều | 2.1 | Ước lượng: −5 đến −10 s wall. Chỉ đáng làm sau #2, #4, #5 | Vừa | Fake timer với PowerSync/`node:sqlite` dễ treo test; làm từng test, không đổi hàng loạt | Thời gian của từng file trong báo cáo JSON của Vitest |

**Không đề xuất:**

- Tăng số worker của Playwright hoặc chạy `check` song song với e2e: CPU đã bận 84% ở 4 worker, chạy song song chỉ làm cả hai chậm đi và e2e dễ flaky hơn.
- Đổi pool Vitest sang `threads`: đo chỉ được 6%.
- Đổi jsdom sang happy-dom: chưa đo, và test đang chọn phần tử theo role và nhãn, nơi hai thư viện cho kết quả khác nhau; rủi ro lớn hơn lợi ích khi các mục trên chưa làm.
- Tối ưu typecheck, lint, build, install: tổng cộng dưới 15 s.

## 4. Kỳ vọng sau khi làm

| Kịch bản | Hiện tại | Sau #1–#4 | Sau #1–#7 |
|---|---:|---:|---:|
| Vitest trong gate | ~100 s | ~72 s (đo riêng từng mục, cộng dồn là ước lượng) | 15–72 s tuỳ diff |
| E2E khi chạy toàn bộ | ~165 s | ~155 s | ~155 s, nhưng xảy ra ít hơn |
| Gate cho PR đụng `shared/` (chạy toàn bộ) | ~4 ph 35 s | ~3 ph 55 s | ~3 ph 50 s |
| Gate cho PR chỉ sửa một màn của `decks` | ~3 ph 30 s | ~3 ph | ước lượng 1 ph 15 s – 1 ph 45 s |
| Thời gian kiểm tra cho cả PR (theo quy trình AGENTS.md hiện tại: `check` rồi `gate`) | ~6 ph 15 s | bằng thời gian gate | bằng thời gian gate |

Các ô "Sau …" là ước lượng từ số đo riêng lẻ; phải đo lại sau mỗi mục vì các mục không cộng tuyến tính.

## 5. Cách đo lại

```bash
# Từng bước của check
cd apps/web && time pnpm typecheck && time pnpm lint && time pnpm exec vitest run

# Phân tích theo file và theo test của Vitest
pnpm exec vitest run --reporter=json --outputFile=/tmp/vitest.json

# E2E với báo cáo JSON (thời gian từng test, số worker)
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers PLAYWRIGHT_JSON_OUTPUT_NAME=/tmp/e2e.json \
  pnpm exec playwright test --reporter=json,line --trace off

# Tìm bước chậm trong một test
DEBUG=pw:api E2E_REUSE_SERVER=1 pnpm exec playwright test e2e/a11y-admin.spec.ts:10 --workers=1 --trace off

# Kế hoạch e2e của một commit so với commit cha
pnpm e2e:affected --list --base <sha>~1
```

Phép chạy lại lịch sử ở mục 2.2 gọi `selectSpecs` (export của `scripts/e2e-affected.mjs`) với `git diff --name-only <sha>~1 <sha>` của từng commit, dùng `affected.json` và các spec hiện tại. Repo được clone nông 50 commit nên mẫu là 49 commit.

## 6. Giới hạn của phân tích

- Chỉ đo trên một máy 4 vCPU; chưa đo trên máy dev thật của chủ dự án.
- Mỗi cấu hình chạy 1–2 lần, chưa lấy trung vị nhiều lần; sai số giữa hai lần chạy cùng cấu hình khoảng 3–6% (Vitest 97,8 s và 103 s; e2e 158 s và 168 s).
- Chưa đo `pnpm test:db` (không nằm trong gate) và lần chạy đầy đủ `E2E_FULL=1` (desktop + theme tối).
- Thời gian agent bỏ ra ngoài các lệnh (nạp skill, kiểm tra trên browser theo CLAUDE.md) không nằm trong phạm vi đo.
