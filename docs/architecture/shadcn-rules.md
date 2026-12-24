# Luật code tầng hiển thị bằng shadcn

Áp dụng cho mọi phiên viết hoặc review code trong `apps/web/src/components/ui`, `shared/ui`, `app/`, `features/*/{ui,screens}` và token trong `src/index.css`. [`DESIGN.md`](../../DESIGN.md) quyết định hình thức (màu, cỡ, bố cục); file này quyết định cách viết code để ra đúng hình thức đó mà không phải sửa đi sửa lại. API chi tiết của từng component: `shadcn docs <tên>` và skill chính thức `shadcn` (SC8). Khi khác nhau: `DESIGN.md` > file này > skill `shadcn` > ví dụ trên mạng. Quyết định gốc: [ADR 0006](decisions/0006-shadcn-presentation-layer.md).

Đọc mục 0 đến 4 trước khi viết dòng code giao diện đầu tiên của một việc. Nhãn: **[máy]** có máy kiểm chặn (mục 9, viết ở M24 bước 1); **[soát]** người review bắt khi đọc code.

## 0. Chốt cho repo

| Mục | Chốt | Vì sao |
|---|---|---|
| Thư viện nền (`base`) | Base UI: `init --base base`, gói `@base-ui/react` | `docs/product/project-brief.md` ghi shadcn/ui + Base UI; mặc định của shadcn từ 2026-07-03; `Drawer` bản Base UI không còn dùng Vaul |
| Kiểu (`style`) | Chọn một lần lúc `init` theo hình khối của concept (nút viên cao 48, bo lớn, bóng nhẹ cùng màu: thử `luma`, `rhea`, `maia`); ghi tên và lý do vào ADR 0006 | `style`, `tailwind.baseColor`, `tailwind.cssVariables` không đổi được sau `init` |
| Token | `tailwind.cssVariables: true` | Đổi giao diện bằng biến CSS, không sửa lớp trong component |
| Icon | `iconLibrary: lucide` (`lucide-react`); gỡ `@heroicons/react`, `@hugeicons/*` | project-brief ghi Lucide React; component do CLI sinh import icon theo `iconLibrary`, Heroicons không nằm trong danh sách CLI hỗ trợ |
| Thông báo nổi | Component `toast` của bản Base UI (`toast.add`), không `sonner` | shadcn chọn loại toast theo base: Base UI dùng `toast` |
| `components.json` | Ở `apps/web/`. `rsc: false`, `tsx: true`, `tailwind.css: src/index.css`. `aliases`: `ui` → `@/components/ui`, `components` → `@/components`, `utils` → `@/shared/lib/utils`, `lib` → `@/shared/lib`, `hooks` → `@/shared/hooks` | Giữ `components/ui` như mặc định của CLI vì tài liệu và skill đều viết `@/components/ui/…`; phần còn lại vào `shared/` theo luật S1, H1 của `check-structure` |
| `cn` | Code của app dùng `cn` của `@/shared/lib/utils` (clsx + tailwind-merge, đã dạy `text-scaled-*`). Không chạy `migrate cn` | Gói `cn` mặc định không biết `text-scaled-*` nên xoá lớp này khi đứng cạnh lớp màu |
| Con trỏ | `init --pointer` | Tailwind v4 để nút dùng con trỏ mặc định |
| Form | React Hook Form + Zod (`zodResolver`) + bộ `Field` | Đã có trong `apps/web/package.json`; là mẫu form chính thức của shadcn |
| Soạn văn bản có định dạng | Lexical qua `@lexical/react` (đã cài), không Tiptap | Codec của domain (`features/exam-authoring/domain/exam-text-marks.ts`, `features/stories/domain/story-markup.ts`) dựng trên trạng thái Lexical ở `shared/lib/rich-text-state.ts`; ADR 0006 cấm sửa domain trong M24 |
| Sáng, tối | Script trước khi vẽ ở `apps/web/index.html` (đọc `sb.appearance`) đặt `.dark` trên `<html>`; không thêm `ThemeProvider` của shadcn | `ThemeProvider` mẫu đặt lớp trong `useEffect`, trang nháy sai chế độ khi tải |
| Cỡ chữ người dùng chọn | `html[data-text-size]` đổi cỡ gốc; mọi cỡ viết bằng `rem` | Cỡ viết bằng px không theo lựa chọn này |

## 1. Thư mục và quyền ghi

- **SC1** `src/components/ui/` chỉ chứa file do CLI tạo; sửa ở đây theo mục 5. Không logic nghiệp vụ, không chuỗi hiển thị, không import `@/features`, `@/l10n`, router, Supabase, PowerSync. [máy]
- **SC2** `@base-ui/react` chỉ được import trong `components/ui/`; nơi khác dùng component đã bọc. [máy]
- **SC3** `screens/`, `hooks/`, `domain/`, `data/` không import `components/ui`, `shared/ui`, `lucide-react` (luật U2). [máy]
- **SC4** `init` có thể tạo `src/lib/`, `src/hooks/` hoặc ghi đè `shared/lib/utils.ts`. Sau `init`: chuyển file theo `aliases`, xoá thư mục thừa (luật S1), và khôi phục `cn` có cấu hình `text-scaled-*` nếu bị ghi đè. Sau mỗi lần `add`, đổi import `cn` về alias utils (`@/shared/lib/utils`, biết `type-*` và `text-scaled-*`); `check-structure` chặn import gói `cn`. Luật cỡ file (L1) và luật màu, chữ của `check-ui` không áp cho `components/ui` (mã của CLI); luật import vẫn áp. [máy]

## 2. CLI

- **SC5** Một phiên bản CLI: gói `shadcn` trong `apps/web/package.json` (`init` thêm vào; nếu không có thì thêm `-D` đúng phiên bản đã `init`). Lệnh: `pnpm --filter @memox/web exec shadcn <lệnh>`. Lúc `init` ghi phiên bản cụ thể (`pnpm dlx shadcn@<x.y.z> init …`), không `@latest`.
- **SC6** Trước khi dùng một component: `shadcn info --json` (base, style, iconLibrary, component đã có) và `shadcn docs <tên>` (cấu trúc lồng nhau, API và ví dụ của bản Base UI). Không đoán prop. [soát]
- **SC7** Thêm: `shadcn add <tên> --dry-run` rồi `shadcn add <tên>`, chỉ khi một màn cần; không `add --all`. Cập nhật: `shadcn add <tên> --diff`, gộp tay, giữ các chỗ đã ghi ở [`shadcn-local-changes.md`](shadcn-local-changes.md) (SC38). Không `--overwrite`, `apply`, `migrate`, `eject` khi chủ dự án chưa đồng ý. [soát]
- **SC8** Skill chính thức: `npx skills@1.7.6 add shadcn/ui --skill shadcn --agent claude-code -y`, thêm `shadcn` vào `ALLOWED_SKILLS` của `check-ui`. Skill có cặp Sai/Đúng cho các luật ở mục 4; khi khác file này thì file này thắng (ví dụ skill dựng trang mẫu bằng `add --all`, repo thì không).
- **SC9** Không chép component từ GitHub, trang web, dự án khác hay trí nhớ; không viết bản riêng của component đã có trong registry. CLI cần `ui.shadcn.com`: bị chặn mạng thì dừng và báo chủ dự án, không lấy từ host khác. [soát]

## 3. Token và theme

- **SC10** Token chỉ ở `src/index.css`: giá trị sáng trong `:root`, tối trong `.dark`, đăng ký trong `@theme inline` (`--color-<tên>: var(--<tên>)`). Không tạo file CSS mới (chỉ có `index.css` và `shared/styles/behaviour.css`). CSS toàn cục của `behaviour.css` đặt trong `@layer base` (hoặc `@utility`): luật rời ngoài layer thắng mọi utility, ví dụ luật vùng chạm từng làm phẳng nút `absolute` (`behaviour-layers.contract.test.ts`); chỉ để ngoài layer khi chủ ý thắng mọi utility, và ghi lý do vào mục này. Ngoại lệ đã ghi: luật của pseudo-element View Transition (`::view-transition-*`) để ngoài layer vì không utility nào chạm tới chúng và luật nối vật thể (`(.object)`) phải thắng luật đứng yên `(*)` cũng ngoài layer (29.4); bảng đường cong và thời lượng chuyển động (`--ease-spring-snappy`, `--ease-out-expo`, `--duration-fast/base/slow`) đặt trong `@layer base` của `behaviour.css` theo kế hoạch M29 29.4, cạnh các utility `motion-*` dùng chúng. Giữ giá trị như `kit.css` của concept, không tự đổi hệ màu. [máy]
- **SC11** Dùng tên token của shadcn; mỗi nền có cặp `-foreground` và dùng cả cặp. Tên kiểu Astryx đã bỏ: trong shadcn `text-primary` là chữ tím, không phải mực.

| Vai trò (`DESIGN.md`) | Token | Lớp |
|---|---|---|
| Nền trang | `--background` | `bg-background` |
| Mực (chữ chính) | `--foreground` | `text-foreground` |
| Chữ phụ | `--muted-foreground` | `text-muted-foreground` |
| Dải sương sau vật thể | `--muted` | `bg-muted` |
| Khối nổi | `--card`, `--card-foreground` | `bg-card text-card-foreground` |
| Menu, popover | `--popover`, `--popover-foreground` | component tự dùng |
| Tím: nút chính, số cần chú ý | `--primary`, `--primary-foreground` | `bg-primary text-primary-foreground`, `text-primary` |
| Chữ liên kết tím ("Xem thêm ›", "Tất cả ›"): đạt AA ở cả sáng và tối; `text-primary` không đạt trên nền tối | `--link` | `text-link` |
| Nút phụ, hover, mục đang chọn | `--secondary`, `--accent` (kèm `-foreground`) | qua `variant`, không tự tô |
| Đường kẻ, viền ô nhập, vòng focus | `--border`, `--input`, `--ring` | `border-border`; `input`, `ring` component tự dùng |
| Sai, xoá | `--destructive` | `text-destructive`, `variant="destructive"` |
| Đúng (thêm) | `--success`, `--success-foreground` | `text-success` |
| Nhấn phụ hồng: chuỗi ngày, vạch thẻ (thêm; chỉ khi chủ dự án chọn phương án a ở 24.N1, xem SC12) | đề xuất `--mark` | `bg-mark`, `border-mark` |
| Trụ cột (thêm) | `--pillar-vocab`, `-exam`, `-story`, `-class`, `-progress`, `-award`, mỗi cái kèm `-foreground` | `bg-pillar-exam text-pillar-exam-foreground` |
| Giấy vật thể (thêm) | `--object`, `--object-foreground`, `--object-muted-foreground`, `--object-line` | `bg-object text-object-foreground` |
| Biểu đồ | `--chart-1` đến `--chart-5` | `chartConfig` trỏ `var(--chart-n)` |
| Ba tầng bề mặt (M29 29.2, Q29.1) | `--surface-canvas` (= `--background`), `--surface-raised` (panel, thẻ, sheet nổi; tối #201C3D), `--surface-paper` (= `--object`) | `bg-surface-raised`; kèm `shadow-card-rest` |
| Tab đang chọn của ô chia đoạn, màn che sau hộp thoại (M29 29.2) | `--segment-on`, `--scrim` | Tabs, Dialog, Sheet tự dùng |
| Độ sâu (M29 29.2) | màu bóng `--shadow-ink`, `--shadow-ink-deep`, `--field-inset`, viền sáng `--edge-specular`, `--primary-specular`; bóng `--shadow-card-rest`, `-card-hover`, `-paper-lift`, `-popover-elevated`, `-segment-on`, `--inset-shadow-field`, `-groove` trong `@theme` | `shadow-card-rest`, `hover:shadow-card-hover`, `inset-shadow-field`; component tự dùng |
| Thanh bên site quản trị | `--sidebar-*` | component tự dùng |

- **SC12** Vật thể giấy giữ màu sáng trong chế độ tối: bọc bằng một lớp phạm vi (ví dụ `.scheme-paper`) khai báo lại token sáng, để điều khiển shadcn bên trong vẽ đúng; không dùng `<button>` thường để né theme. Bảng màu người học chọn (`shared/lib/app-theme.ts`), nếu giữ: mỗi bảng là một khối `[data-palette=…]` khai báo lại cùng các biến; id đã lưu `studybloom-*` giữ nguyên, nhãn hiển thị là tên trung tính ([ADR-0007](decisions/0007-remove-flower-motif.md) mục 4). Không token hay lớp mang mô-típ hoa: không `--blossom`, `--petal` (tên trong `kit.css` của concept M23), `bloom`, `blossom`, `petal` ([ADR-0007](decisions/0007-remove-flower-motif.md)). Màu hồng: chủ dự án chọn bỏ hồng ở 24.N1 (phương án b2, 2026-12-10): chuỗi ngày và vạch thẻ dùng tím, trụ cột Tiến độ xanh mòng két; ở chế độ tối chip và ô biểu tượng trụ cột là màu trụ cột 18 % trên surface, chữ nhạt (`DESIGN.md` mục "Nhận diện"). Nền phần chưa đầy của mức thuộc (thay `--petal`): token trung tính theo vai trò (`--track` của `kit.css`).
- **SC45** Không mô-típ hoa trong code và chuỗi hiển thị: không `bloom`, `blossom`, `petal` ở tên, khoá i18n, lớp, thuộc tính `data-*`, chuỗi; tên app hiển thị là MemoX, không "StudyBloom". Chỉ các định danh giữ có chủ đích ở [ADR-0007](decisions/0007-remove-flower-motif.md) mục 9 còn chữ `studybloom` (gói, khoá lưu, `com.studybloom`, id bảng màu `studybloom-bloom`, dấu `// studybloom:`, font nội bộ `StudyBloom Keys`); chú thích không tính. [máy]
- **SC46** `data-free-name` chỉ đánh dấu một tên người dùng gõ (người, trung tâm, lớp): phần tử chứa đúng một biểu thức dữ liệu (`{org.name}`), không chữ viết sẵn, không `t()`. `verify:screen` cho tên mang dấu này xuống dòng (cảnh báo `name-wraps`), nên tiêu đề app tự viết không được mang nó (Reviewer 24.2l). [máy]
- **SC47** Màu trụ cột chỉ để nhận ra trụ cột (DESIGN.md "Màu nhận ra trụ cột"): vật thể chỉ tô màu trụ cột của nó (`OBJECT_PILLARS` trong `scripts/check-ui.mjs`; bìa bộ thẻ luôn là giấy từ vựng, bìa truyện là giấy truyện, vé lớp, ô mã lớp, ô ngày bài giao là bạc hà của lớp, tờ đề nhỏ là xanh của thi; chủ dự án 2026-12-11, M24 P4, `docs/process/m24-home-review/README.md:58`); màn không chọn `tone` cho vật thể trong `FIXED_TONE_TAGS` (`DeckCover`, `DeckCoverThumb`, `StoryBook`, `ClassTicket`, `ClassMarkTile`, `AssignmentDateTile`, `MiniSheet`, `ExamRowContent`, `ExamListRow`); không mảng nào lấy màu trụ cột lần lượt theo vị trí (`TONES[index % TONES.length]`, `TONES[i % 6]`, `TONES.at(i % n)`, review M24 R1); trong file vật thể, `variant=` hay `tone=` của trụ cột khác cũng đỏ (`<Badge variant="exam">` trên thẻ học). Chip trạng thái dùng `secondary` hoặc `accent`, không variant trụ cột. [máy]
- **SC48** Nhóm từ 2 nút hành động trở lên đặt trong `ActionGroup` (`shared/ui/action-group.tsx`; DESIGN.md "Nhóm nút"), không `flex-wrap`: trên điện thoại `flex-wrap` để lại một nút lẻ ở hàng dưới (Công cụ của trang Học, review M24 vòng 2, P8). `ActionGroup` đo bề rộng tự nhiên của các nút trước khi vẽ: vừa thì một hàng, không vừa thì xếp chồng, mọi nút `w-full`. Chữ hay menu ⋯ đi kèm thì đặt ngoài nhóm. Nút hành động là `Button`, link có `buttonVariants`, hay component của màn tên `…Button`, `…Action`, `…Link`; không tính nút icon (`size="icon*"`) và chip (Badge, Toggle); nút sinh từ `.map()` tính là nhóm (vòng 2: thanh thêm khối của trình soạn chương). Chip trạng thái dạng link đánh dấu `data-chip`, thanh lọc đánh dấu `data-filter-bar`: probe `ragged-actions` của verify-screen loại theo dấu đó, chặn ở mọi cỡ chữ. Chủ dự án 2026-12-11. [máy]
- **SC49** Không viết comment trong `apps/web/src` (`.ts`, `.tsx`, `.css`, kể cả test và `components/ui`; chủ dự án 2026-12-11, [ADR 0010](decisions/0010-no-comments-in-web-source.md)). Lý do, quyết định, mã sổ lỗi ghi ở sổ lỗi, `docs/` hoặc commit message. Chỉ giữ comment có chức năng (danh sách `KEEP` của `scripts/strip-comments.mjs`: `/// <reference`, `eslint-`/`oxlint-disable`, `@ts-expect-error`…, `@vitest-environment`, `@vite-ignore`, `#__PURE__`). Xoá: `node scripts/strip-comments.mjs --write`. [máy]
- **SC13** Bo góc: ghim từng bậc `--radius-sm` đến `--radius-4xl` trong `@theme inline` theo concept (thay dòng có sẵn, không thêm khối thứ hai). Bóng: `--shadow-*` trong `@theme`, không `inline`. Không `rounded-*`, `shadow-*` ngoài thang. [soát]
- **SC14** Font: `@import` các gói `@fontsource` ở đầu `index.css`; `--font-sans` là Be Vietnam Pro, rồi Noto Sans KR (chữ Hàn rơi xuống đây), rồi font hệ thống; `--font-heading` trỏ `--font-sans`. Gỡ gói font không dùng.
- **SC15** Chữ theo vai trò: mỗi vai trò một `@utility type-<vai>` gồm cỡ, dòng, độ đậm, khít, đơn vị `rem`; bản máy tính đặt trong `@media (width >= 48rem)` lồng trong utility (kiểm bằng build và đo computed style ở 360 và 1440). Vai trò: `type-title` (tiêu đề màn), `type-heading` (tiêu đề nhóm), `type-item` (tên hàng), `type-body`, `type-meta` (chữ phụ), `type-label` (nhãn, chip, link), `type-button`, `type-stat`, `type-score` (điểm của màn kết quả thi, 56/80), `type-input`, `type-tab`, `type-logo`, `type-key` (chữ trên phím bàn phím Hangul, 18 px font StudyBloom Keys, chỉ trong `shared/ui/hangul-keyboard.tsx`; 24.2r). Giá trị: `DESIGN.md` mục Chữ, Cỡ và bảng Thang B ở `docs/process/ui-exemplars/client/review/23-1b/README.md` (máy tính giữ concept tới khi chủ dự án duyệt). Không dùng khoá `--text-*` hay lớp `text-<tên>` cho cỡ chữ: tailwind-merge coi `text-<lạ>` là màu và xoá nó khi đứng cạnh `text-muted-foreground`. Chữ trên thẻ học vẫn là `text-scaled-*` (đã dạy trong `cn`).
- **SC16** Chế độ tối chỉ đi qua token: không lớp `dark:` cho màu. [máy]

## 4. Viết view

**Dùng component**

- **SC17** Có component thì dùng component: `Button`, `Input`, `InputGroup`, `Textarea`, `Field`, `Select`, `NativeSelect`, `Combobox`, `Checkbox`, `RadioGroup`, `Switch`, `ToggleGroup`, `Tabs`, `Dialog`, `AlertDialog`, `Sheet`, `Drawer`, `Popover`, `Tooltip`, `DropdownMenu`, `Card`, `Alert`, `Empty`, `Skeleton`, `Spinner`, `Badge`, `Separator`, `Avatar`, `Item`, `Progress`, `Table`. Cấm `<button>`, `<input>`, `<select>`, `<textarea>`, `<dialog>`, `<table>`, `<hr>` trong `features/*/ui`, `shared/ui`, `app/`. Chọn tệp dùng `FileField` của `shared/ui` (chữ "Chọn tệp", tên tệp hay "Chưa chọn tệp" qua `useT`; ô tệp gốc ẩn vẫn là điều khiển); `type="file"` chỉ có trong `shared/ui/file-field.tsx` (24.2q). [máy]
- **SC18** Chọn đúng loại. Xác nhận mất dữ liệu: `AlertDialog` (bọc một lần thành hộp thoại xác nhận trong `shared/ui`). Việc cần nhập: `Dialog`. Lọc hoặc chi tiết bên cạnh trên máy tính: `Sheet`. Bảng kéo từ dưới lên trên điện thoại: `Drawer`. Nội dung nhỏ khi bấm: `Popover`. `Tooltip` chỉ là gợi ý khi rê chuột, không mang thông tin chỉ có ở đó (điện thoại không rê chuột). Rỗng: `Empty`. Đang tải: `Skeleton`. Lời nhắc: `Alert`. Viên trạng thái: `Badge`. Đường chia: `Separator`. Hai đến bảy lựa chọn: `ToggleGroup`, không dãy `Button` tự giữ trạng thái. [soát]

**Base UI, không phải Radix**

- **SC19** Viết theo API Base UI; đa số ví dụ cũ trên mạng là Radix. [máy cho ba ý đầu]
  - Đổi phần tử bằng `render`, không `asChild`.
  - Biến thể trạng thái `data-open:`, `data-closed:`…, không `data-[state=open]:`.
  - `ToggleGroup`, `Accordion`: `multiple` là boolean, `value` và `defaultValue` luôn là mảng; không `type="single"` hay `type="multiple"`.
  - `Select`: truyền `items` cho gốc; ô trống là một mục `value: null`; state điều khiển có kiểu `T | null`.
  - `Slider` một núm nhận số, không mảng.
  - `Tabs` mặc định kích hoạt bằng tay; cần đổi tab theo tiêu điểm thì `activateOnFocus`.
  - Chặn đóng: `onOpenChange(open, details)` rồi `details.cancel()`, không `event.preventDefault()` trong `onEscapeKeyDown`.

**Liên kết và nút**

- **SC20** Điều hướng trong app dùng `Link` của TanStack Router. Liên kết trông như nút: `<Link className={buttonVariants({ variant, size })}>`. Không `Button render={<a … />}` hay `nativeButton={false}` cho liên kết (Base UI đặt `role="button"`, mất nghĩa liên kết); không `<a href="/…">` cho đường dẫn trong app. [máy]
- **SC21** `Button` không có `isLoading`, `isPending`: đang chạy thì `disabled` và `<Spinner data-icon="inline-start" />`. Nút chỉ có icon phải có `aria-label` lấy từ `useT()`. [máy cho ý đầu]

**className, màu, chữ**

- **SC22** `className` truyền vào component của `components/ui` chỉ để bố cục: lề ngoài, bề rộng, `max-w-*`, vị trí trong lưới, `self-*`, `order-*`. Không màu, chữ, bo góc, bóng; không chiều cao trên điều khiển (`Button`, `Input`, `SelectTrigger`, `Toggle`, `TabsList`, `InputOTP`). Muốn khác thì dùng `variant`, `size`; một kiểu lặp lại thì thêm biến thể (mục 5). [máy]
- **SC23** Màu chỉ qua token: cấm hex, `rgb()`, `oklch()`, màu Tailwind có sẵn (`bg-teal-700`), `bg-white`, `bg-black`, `text-white`, `text-black`. Đúng, sai, cảnh báo dùng `Badge` hoặc token. [máy]
- **SC24** Chữ chỉ qua `type-*` (và `text-scaled-*` trên thẻ học): cấm `text-xs` đến `text-9xl`, `font-thin` đến `font-black`, `tracking-*`; `leading-*` chỉ đi cùng `text-scaled-*`. `type-logo` (800) chỉ ở logo. [máy]
- **SC25** Không giá trị tuỳ ý `[...]` trong lớp, không lớp `!` (important), không `style` cho màu, cỡ, khoảng cách; `style` chỉ để truyền biến CSS tính lúc chạy (bề rộng thanh tiến độ, cỡ chữ thẻ). Thiếu giá trị thì thêm token hoặc `@utility`. [máy]
- **SC26** Ghép lớp có điều kiện bằng `cn()` của `@/shared/lib/utils`; không chuỗi mẫu `` `… ${x}` `` trong `className`. Viết đủ tên lớp: Tailwind không thấy lớp ghép lúc chạy (`bg-pillar-${x}`), nên dùng bảng tra từ giá trị sang chuỗi lớp đầy đủ hoặc biến thể `cva`. [máy]
- **SC27** Khoảng cách bằng `flex`/`grid` với `gap-*`, không `space-x-*`, `space-y-*`. Rộng bằng cao thì `size-*`. Cắt một dòng bằng `truncate`. Không `z-*` trên overlay (component tự lo lớp chồng); `z-*` chỉ ở `app/` và `shared/ui`. [máy]

**Cấu trúc**

- **SC28** Lồng đúng như mục Composition của `shadcn docs`. [máy cho Title và AvatarFallback]
  - Mục nằm trong nhóm: `SelectItem` trong `SelectGroup`, `DropdownMenuItem` trong `DropdownMenuGroup`, `CommandItem` trong `CommandGroup`.
  - `TabsTrigger` nằm trong `TabsList`.
  - `Card` có tiêu đề thì dùng đủ phần: `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`.
  - `Avatar` luôn có `AvatarFallback`.
  - `Dialog`, `AlertDialog`, `Sheet`, `Drawer` luôn có `…Title` (ẩn bằng `sr-only` nếu cần).
  - Hộp thoại mở từ menu: màn giữ `open`/`onOpenChange`, hộp thoại đặt ngoài menu.

**Icon**

- **SC29** Chỉ `lucide-react`. Truyền component (`icon={BellIcon}`), không chuỗi tên rồi tra bảng. Icon trong `Button` có `data-icon="inline-start"` hoặc `"inline-end"`; không lớp cỡ (`size-4`) trên icon nằm trong component. [máy cho gói icon]

**Form**

- **SC30** `useForm` + `zodResolver` + `Controller`. Mỗi ô là một `Field` trong `FieldGroup`; `FieldLabel htmlFor` khớp `id` của ô. Lỗi: `data-invalid` trên `Field` và `aria-invalid` trên ô, `FieldError` chỉ khi có lỗi. Khoá: `data-disabled` trên `Field` và `disabled` trên ô. Nhóm checkbox, radio: `FieldSet` + `FieldLegend`. Nút hay icon trong ô nhập: `InputGroup` + `InputGroupInput` + `InputGroupAddon`, không đặt tuyệt đối. Giữ thuộc tính của trình duyệt (`type`, `inputMode`, `autoComplete`, `required`). Ô nhập và ô chọn chữ 14 px (`type-input`); riêng ô gõ chữ trên iOS giữ 16 px để Safari không tự phóng to trang (đã có trong utility). Lời lỗi qua `useT()`. [soát]

**Thông báo**

- **SC31** `toast.add({ title, description, type })` từ `@/components/ui/toast`; một `Toaster` trong khung app; không import `sonner`. [máy]

**Điện thoại**

- **SC32** Mọi vùng bấm ít nhất 44×44 px ở bề rộng 360 (nút chính 48 theo `DESIGN.md`). Chiều cao điều khiển đặt một lần trong `components/ui` và đổi cùng nhau: đổi nút thì đổi cả ô nhập, `Select`, `Toggle`, `Tabs`, `InputOTP`, nếu không form sẽ lệch. [máy: `verify:screen`]
- **SC33** Vùng an toàn: thanh tab, `Drawer`, toast dùng `@utility` riêng (ví dụ `pb-safe`) đọc `env(safe-area-inset-*)`. `Drawer` cao theo nội dung, cuộn bên trong bằng `flex-1 overflow-y-auto`; iOS Safari cần `body { position: relative }` để nền phủ kín sau khi cuộn. [soát]
- **SC34** Bố cục máy tính viết bằng `md:` (48rem, cùng mốc với `useIsMobile`): từ md có thanh trên của máy tính, nội dung một cột giới hạn bề rộng. Chia cột (cột phụ cố định, form hai cột, hàng đầu trang hơn 2 hành động, lưới hai nửa) chỉ từ `lg:` (64rem); hero hai nửa của trang Học từ `xl:` (80rem). Lead quyết 2026-12-10, Reviewer session_01RqMnKfax9i1jSQZLswnFLu đồng ý; chờ chủ dự án xác nhận. Concept chỉ có media query max-width 719px, đây là quyết định mới. `verify:screen --final` đo 768 và 1024 (24.2k). `useIsMobile` chỉ dùng khi cấu trúc khác hẳn (`Dialog` trên máy tính, `Drawer` trên điện thoại), không dùng để đổi kiểu. Chuyển động tự viết bọc `motion-safe:` hoặc kiểm `prefers-reduced-motion`. [soát]

**Truy cập và chữ**

- **SC35** Không chuỗi hiển thị viết thẳng trong JSX, kể cả `aria-label`, `placeholder`, `title`: qua `useT()`. Chữ Hàn có `lang="ko"` và `break-keep` (không bẻ giữa từ). Không bỏ vòng focus (`outline-none` mà không có `ring` thay). Không ghi đè thuộc tính `aria-*` mà Base UI đặt. [soát; axe trong `verify:screen`]

**Hiệu năng**

- **SC36** Component nặng (`Chart`/recharts, `Calendar`, trình soạn Lexical, `Carousel`) chỉ nạp trong route cần nó (route tách chunk hoặc `lazy`). Icon import theo tên, không import cả gói. [soát]

## 5. Sửa file trong `components/ui`

- **SC37** Thứ tự thử: `variant`/`size` có sẵn → `className` bố cục → thêm hoặc sửa biến thể `cva` trong file → khối ghép trong `shared/ui`. Chỉ sửa file khi: ánh xạ `DESIGN.md` lúc dựng nền (chiều cao, bo góc, biến thể nút); một kiểu cần ở hai màn trở lên; hành vi sai với sản phẩm. Không đổi tên prop, không bỏ `data-slot`, không đổi API.
- **SC38** Mỗi file đã sửa có một dòng trong [`shadcn-local-changes.md`](shadcn-local-changes.md): đổi gì, vì sao (WP). Khi cập nhật bằng `--diff`, giữ các chỗ đó. Không ghi bằng comment đầu file (SC49, [ADR 0010](decisions/0010-no-comments-in-web-source.md); trước 2026-12-11 là dòng `// studybloom: …`). [soát]
- **SC39** Không thêm file tự viết vào `components/ui`; khối của app ở `shared/ui`. Mỗi component có trong `components/ui` phải hiện trên trang `/dev` (SC44). [máy]

## 6. Khối trong `shared/ui`

- **SC40** Khối nhận `className` (chỉ bố cục) và ghép `cn(lớp gốc, className)` với `className` đứng cuối; đặt `data-slot="<tên>"` ở gốc; nhận `ref` như prop (React 19, không `forwardRef`). Ghép bằng thành phần con thay cho chuỗi prop boolean (skill `vercel-composition-patterns`). Chỉ nhận chữ, số đã định dạng và hàm xử lý; mọi chữ do màn truyền vào.

## 7. Test

- **SC41** Test cạnh file, render qua `renderWithIntl`. Tìm phần tử theo vai trò và tên (`getByRole('button', { name })`), không theo lớp CSS hay `data-slot`. Popup nằm trong portal nên tìm bằng `screen`. Thao tác bằng `userEvent`. Khẳng định về thứ một hàm async tạo ra (số lần gọi mock DB, hàng ghi, state của store sau khi lưu) luôn đi qua `waitFor` hoặc `findBy…`: hàm lưu có thể chờ một bước khác (ví dụ chờ id) trước khi ghi, nên khẳng định ngay sau thao tác chạy trước khi ghi xảy ra (mẫu: `app/providers/preferences-bridge.test.tsx`).
- **SC42** jsdom thiếu API trình duyệt (`ResizeObserver`, `matchMedia`, `PointerEvent`, `scrollIntoView`…): thêm một lần vào file setup chung của Vitest, không giả trong từng test.
- **SC43** Không test bên trong `components/ui` (mã của CLI). Test cách app dùng nó: state và hành động trong registry, `aria-invalid`, `disabled`, hộp thoại có tiêu đề.
- **SC44** Trang `/dev` (chỉ có trong bản build `VITE_E2E=1`) hiện: mọi component đã cài; ma trận trạng thái (mặc định, hover, focus, active, disabled; nút thêm đang tải; ô nhập thêm lỗi); chữ dài và rỗng; ở 360 và 1440, sáng và tối. Kiểm phủ bằng `showcase-coverage.mjs` của skill `shadcn` hoặc script tương đương trong `scripts/`. [máy]

## 8. Bẫy đã biết

| Bẫy | Cách đúng |
|---|---|
| Agent quen Radix viết `asChild`, `type="single"`, `data-[state=open]` | SC19; `check-ui` chặn |
| `cn()` xoá cỡ chữ đặt tên `text-<tên>` khi đứng cạnh lớp màu | `type-*` (SC15); `text-scaled-*` đã dạy trong `shared/lib/utils.ts` |
| `init` ghi đè `shared/lib/utils.ts` thành một dòng `export { cn } from "cn"` | Khôi phục bản có cấu hình (SC4); không `migrate cn` |
| Lớp ghép lúc chạy không được Tailwind sinh ra | Chuỗi lớp đầy đủ (SC26) |
| `--overwrite` xoá chỗ đã sửa | `--diff` rồi gộp tay (SC7) |
| Cài hết component, agent dùng lung tung | Chỉ thêm khi màn cần (SC7) |
| Vite: `tsc --noEmit` ở gốc không kiểm gì | `pnpm --filter @memox/web run typecheck` |
| File CLI vừa sinh lỗi strict (import thừa) | Sửa trong file, ghi `studybloom:` |
| `Select` (Base UI) hiện giá trị thô | Truyền `items` |
| `Command` đặt thẳng trong trang cuộn trang khi mở | Điều khiển `value`, giá trị đầu `"none"` |
| `Sidebar` mặc định `fixed`, thoát khỏi khung trên `/dev` | Trên `/dev`: `SidebarProvider className="min-h-0"`, `collapsible="none"` |
| `Sidebar` trên điện thoại không mở | Dùng `openMobile`, `setOpenMobile`, không `open` |
| `Resizable` (react-resizable-panels v4) bỏ `direction` và cỡ dạng số | `orientation`, `defaultSize="40%"` |
| Hộp thoại đặt trong mục menu bị gỡ khi menu đóng | State ở màn, hộp thoại ngoài menu (SC28) |
| Nút trong Tailwind v4 dùng con trỏ mặc định | `init --pointer` |
| `Drawer` trên iOS Safari: nền phủ hở sau khi cuộn | `body { position: relative }` (SC33) |
| jsdom: bấm không ăn vì thiếu API con trỏ | Polyfill ở setup chung (SC42) |

## 9. Máy kiểm (M24 bước 1)

`check-ui` báo theo mã SC, mỗi luật có test trong `scripts/check-ui.test.mjs`. Phạm vi mặc định: `features/*/ui`, `shared/ui`, `app/`, không gồm `components/ui` trừ khi dòng dưới nói khác.

| Luật | Máy | Bắt gì |
|---|---|---|
| SC1 | `check-ui` | File trong `components/ui` import `@/features`, `@/l10n`, router, Supabase, PowerSync |
| SC2 | `check-structure` | Import `@base-ui/react` ngoài `components/ui` |
| SC4 | `check-structure` | L1 (300 dòng) bỏ qua `components/ui`; S1 vẫn chặn `src/lib/`, `src/hooks/` do `init` tạo; chặn import gói `cn` (CLI ghi `from "cn"` vào file mới thêm: đổi sang `@/shared/lib/utils`) |
| SC3 | `check-structure` U2 | Gói icon của U2 đổi từ `@heroicons/react` sang `lucide-react` |
| SC10 | `check-ui` | File `.css` ngoài `index.css`, `shared/styles/behaviour.css` |
| SC16, SC23 | `check-ui` | `dark:` với lớp màu; hex, `rgb(`, `oklch(`; màu Tailwind có sẵn; `white`, `black` |
| SC17 | `check-ui` | Thẻ `<button`, `<input`, `<select`, `<textarea`, `<dialog`, `<table`, `<hr` |
| SC19 | `check-ui` | `asChild`, `data-[state=`, `type="single"`, `type="multiple"` |
| SC20 | `check-ui` | `<a href="/`, `nativeButton={false}` |
| SC21 | `check-ui` | `isLoading`, `isPending` trên `<Button` |
| SC22 | `check-ui` | Lớp màu, chữ, `rounded-`, `shadow-` trong `className` của component import từ `@/components/ui`; `h-` trên điều khiển |
| SC24 | `check-ui` | `text-(xs\|sm\|base\|lg\|xl\|2xl…9xl)`, `font-(thin…black)`, `tracking-`, `leading-` không đi cùng `text-scaled-` |
| SC25 | `check-ui` | `[` trong lớp, lớp kết thúc bằng `!`, `style={{` có màu hoặc `px` |
| SC26 | `check-ui` | `` className={` `` có `${` |
| SC27 | `check-ui` | `space-x-`, `space-y-`; `z-` trong `features/*/ui` |
| SC28 | `check-ui` | File có `DialogContent`, `AlertDialogContent`, `SheetContent`, `DrawerContent` mà thiếu `Title` tương ứng; `AvatarImage` mà thiếu `AvatarFallback` |
| SC29 | `check-ui` | Import gói icon khác `lucide-react` |
| SC31 | `check-ui` | Import `sonner` |
| SC32 | `verify:screen` | Phần tử bấm được nhỏ hơn 44×44 ở 360; quá 4 cỡ chữ giao diện trên điện thoại |
| SC39, SC44 | script của `/dev` | Component trong `components/ui` không hiện trên `/dev` |
| SC45 | `check-ui` | `bloom`, `blossom`, `petal` (không phân biệt hoa thường, sau khi bỏ chú thích và định danh của ADR 0007 mục 9) trong `apps/web/src` (cả test), `apps/web/e2e`, `index.html`, `vite.config.ts`, `capacitor.config.ts`, tên app native, `supabase/functions` |
| SC46 | `check-ui` | `data-free-name` trên phần tử mà nội dung không phải đúng một `{biểu thức}`, hoặc là `{t(…)}`, chuỗi, thẻ |
| SC47 | `check-ui` | token `pillar-*`, `deck-stack-*` của trụ cột khác trong file vật thể của `OBJECT_PILLARS`; `tone=` trên thẻ của `FIXED_TONE_TAGS`; `variant=`/`tone=` của trụ cột khác trong file vật thể; mảng hằng chứa từ hai trụ cột được chọn theo vị trí (`% NAME.length`, `NAME[… % …]`, `NAME.at(… % …)`); ở mọi TS/TSX của `apps/web/src` (không tính test) |
| SC48 | `check-ui` | phần tử có `flex-wrap` trong class mà con trực tiếp có từ 2 nút hành động (`Button`, link `buttonVariants`, component `…Button`/`…Action`/`…Link`, lớp lấy từ `const x = buttonVariants(…)`), không tính nút icon; nút sinh từ `.map()` tính là hai; trừ chính `ActionGroup` |
| SC49 | `check-ui` (bộ tìm của `scripts/strip-comments.mjs`) | comment dòng, khối, JSDoc, `{/* … */}` trong JSX, comment CSS ở mọi `.ts`/`.tsx`/`.css` của `apps/web/src` (bỏ file sinh và comment trong `KEEP`) |
| SC50 | `check-ui` | `<SectionSurface` mang bề mặt nổi (`surface="raised"` hoặc mặc định không truyền `surface`) lồng bên trong một `<SectionSurface` `raised` khác trong cùng cây JSX của file (trừ phần tử nằm trong khung xem trước cô lập `data-preview-frame`) |

## Nguồn

- shadcn: [Docs](https://ui.shadcn.com/docs), [components.json](https://ui.shadcn.com/docs/components-json), [Theming](https://ui.shadcn.com/docs/theming), [CLI](https://ui.shadcn.com/docs/cli), [Skills](https://ui.shadcn.com/docs/skills), [Forms với React Hook Form](https://ui.shadcn.com/docs/forms/react-hook-form), [Field](https://ui.shadcn.com/docs/components/field), [Button](https://ui.shadcn.com/docs/components/button), [Sidebar](https://ui.shadcn.com/docs/components/sidebar), [Drawer](https://ui.shadcn.com/docs/components/drawer), [Toast](https://ui.shadcn.com/docs/components/toast), [Tailwind v4](https://ui.shadcn.com/docs/tailwind-v4), changelog [Base UI là mặc định (2026-07)](https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default), [Component Composition (2026-04)](https://ui.shadcn.com/docs/changelog/2026-04-component-composition), [cn (2026-09)](https://ui.shadcn.com/docs/changelog/2026-09-cn).
- Skill chính thức `shadcn` (luật kèm cặp Sai/Đúng): [SKILL.md](https://github.com/shadcn-ui/ui/blob/main/skills/shadcn/SKILL.md), [rules/styling.md](https://github.com/shadcn-ui/ui/blob/main/skills/shadcn/rules/styling.md), [rules/composition.md](https://github.com/shadcn-ui/ui/blob/main/skills/shadcn/rules/composition.md), [rules/forms.md](https://github.com/shadcn-ui/ui/blob/main/skills/shadcn/rules/forms.md), [rules/icons.md](https://github.com/shadcn-ui/ui/blob/main/skills/shadcn/rules/icons.md), [rules/base-vs-radix.md](https://github.com/shadcn-ui/ui/blob/main/skills/shadcn/rules/base-vs-radix.md), [customization.md](https://github.com/shadcn-ui/ui/blob/main/skills/shadcn/customization.md), [design-system.md](https://github.com/shadcn-ui/ui/blob/main/skills/shadcn/design-system.md).
- Tailwind: [Tên lớp ghép lúc chạy](https://tailwindcss.com/docs/detecting-classes-in-source-files).
- Cộng đồng: [21st.dev, sửa component shadcn](https://21st.dev/blog/customise-shadcn-components), [OpenReplay, Radix sang Base UI](https://blog.openreplay.com/shadcn-ui-radix-base-ui-switch/), [tailwind-merge #368, cỡ chữ đặt tên bị xoá](https://github.com/dcastil/tailwind-merge/issues/368), [shadcn discussion #9756](https://github.com/shadcn-ui/ui/discussions/9756), [Vercel Academy, cập nhật component](https://vercel.com/academy/shadcn-ui/updating-and-maintaining-components).
- WCAG 2.5.5 Target Size (44×44 CSS px): [w3.org](https://www.w3.org/WAI/WCAG21/Understanding/target-size.html).
