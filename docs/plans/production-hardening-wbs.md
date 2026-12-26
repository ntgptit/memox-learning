# MemoX — WBS: Hardening Production & Xanh hoá toàn hệ thống (Phần 1)

Kế hoạch củng cố nền tảng production sau khi chuyển hosting sang **Cloudflare Workers Static Assets** (`https://memoxlearning.com`) và xử lý các nút thắt kỹ thuật đang mở (`nightly.yml`, client logs telemetry, khởi động lạnh hàng đợi tải lên, guard của `gate.mjs`, lỗi 403 màn Admin Ebook).

- **Tài liệu liên quan:** [`docs/runbooks/cloudflare-setup.md`](../runbooks/cloudflare-setup.md), [`docs/runbooks/client-logging.md`](../runbooks/client-logging.md), [`docs/runbooks/production.md`](../runbooks/production.md).
- **Trạng thái:** ⬜ chưa làm · 🔶 làm một phần · ✅ xong kèm code và test trong repo.

## 1. Danh sách Work Package (WBS)

| ID | Hạng mục | Phạm vi | Cỡ | Trạng thái |
|---|---|---|---|---|
| `PH-01` | **Cloudflare Builds telemetry cho Client Logs** | Thêm `resolveBuildMeta(env)` hỗ trợ `WORKERS_CI_COMMIT_SHA` / `WORKERS_CI_BRANCH`, `CF_PAGES_*` và fallback `VERCEL_*` cho `apps/web/vite.config.ts` + unit test trong `log-source.test.ts` + cập nhật `docs/runbooks/client-logging.md` | S | ✅ |
| `PH-02` | **Xanh hoá Nightly CI (`nightly.yml` + route 202/202)** | Cài `pillow` trong `.github/workflows/nightly.yml` cho `tools/ebook-art-gen: unittest`; chống orphan 1 từ ở dòng cuối của khối `page-note` trong `packages/ebook-templates/src/core/blocks/content-blocks.tsx` để route `/ebooks/.../chapters/...` sạch | S | ✅ |
| `PH-03` | **Tối ưu khởi động lạnh hàng đợi tải lên (`ps_crud`)** | Thêm bộ lọc chuỗi rẻ `instr(data, '"notification_marks"') > 0` trước `json_extract(data, '$.type') = 'notification_marks'` trong `select-pending-notification-marks.sql` để tránh parse JSON toàn bộ dòng nặng của bảng khác lúc mở app + unit test trong `inbox-repository.test.ts` | S | ✅ |
| `PH-04` | **Chặn quên danh sách `ALWAYS` ngay ở diff chỉ `apps/web/`** | Cho `planGate` trong `scripts/gate.mjs` chạy thêm `scripts/unit-affected.test.mjs` (< 0.3 s) khi có vùng `web` mà không có vùng `scripts` + test trong `scripts/gate.test.mjs`; đóng sổ lỗi `2026-12-24-fs-reading-test-list-unchecked-for-web-only-diff` | S | ✅ |
| `PH-05` | **Vá lỗi 403 (`42501`) màn Admin Soạn chương Ebook (`loadMediaAssetStatuses`)** | Thêm RPC `fc_ebooks_get_media_asset_statuses` (migration + routine + test SQL `pnpm test:db` dưới vai trò `authenticated`), áp migration lên production trước rồi bỏ select thẳng `media_assets` ở `ebook-admin-api.ts`; đóng `2026-12-24-ebook-chapter-studio-media-status-forbidden` | M | ⬜ (tách PR riêng có migration DB + `test:db`) |
