# Deck Card Hide Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cho phép ẩn/hiện từng thẻ (và hàng loạt) ngay trong danh sách thẻ của bộ, kèm bộ lọc `Đã ẩn` và toast Hoàn tác, dùng lại cờ `card_progress.is_excluded` đã áp dụng trên cả 5 chế độ học.

**Architecture:** Mở rộng `DeckCardFilter` trong `features/catalogue` thêm `'excluded'`; nối `toggleExcluded` (kèm toast Hoàn tác) và thao tác hàng loạt ẩn/hiện trong `features/decks`; thêm nút biểu tượng con mắt và trạng thái mờ nhẹ cho thẻ đã ẩn trên `DeckCardRow`.

**Tech Stack:** React 19, TypeScript, Tailwind CSS, shadcn UI (`Button`, `Badge`, `DropdownMenu`), PowerSync SQLite (`ProgressMaintenanceRepository`), Vitest + Testing Library.

**Spec:** `docs/product/features/2026-12-22-deck-card-hide-design.md`

## Global Constraints

- Không viết comment trong `apps/web/src` (ADR-0010, SC49).
- Cập nhật sổ đăng ký màn hình (`docs/screens/*.yaml`) và sinh lại `docs/_generated/screen-registry.md` trong cùng thay đổi.
- Mọi chuỗi hiển thị đi qua `useT()` với đủ 3 ngôn ngữ `vi`, `en`, `ko`.

## Review Focus

- Bấm Hoàn tác trên toast phải khôi phục đúng thẻ vừa đổi, kể cả khi người dùng bấm ẩn thẻ khác ngay sau đó.
- Khi đang ở chế độ chọn nhiều (`selecting`), nút ẩn/hiện trên từng dòng phải ẩn đi để không vướng checkbox.
- Thẻ đã ẩn vẫn hiển thị ở bộ lọc `Tất cả`, không xuất hiện ở `Cần ôn / Mới / Đã thuộc`, và chỉ mình nó xuất hiện ở `Đã ẩn`.
- URL query `?filter=excluded` phải được `parseDeckCardViewSearch` giữ lại và `needsAllDeckCards` trả `true`.
- Thẻ mới tạo chưa có dòng `card_progress` hoặc đã có tiến độ SRS khi bấm ẩn vẫn giữ nguyên hộp và số lần trả lời (đã đảm bảo qua `ProgressMaintenanceRepository.setExcluded`).

---

### Task 1: Update screen registry

**Files:**
- Modify: `docs/screens/actions.yaml`
- Regenerate: `docs/_generated/screen-registry.md`

- [ ] **Step 1:** Update `ACT-C-DECK-DETAIL-FILTER-STAGE`, `ACT-C-DECK-DETAIL-EXCLUDE`, and add `ACT-C-DECK-DETAIL-BULK-EXCLUDE` in `docs/screens/actions.yaml`.
- [ ] **Step 2:** Regenerate `docs/_generated/screen-registry.md` and validate with `ui_inventory`.

### Task 2: Add `excluded` filter in catalogue domain

**Files:**
- Modify: `apps/web/src/features/catalogue/domain/deck-card-view.ts`
- Test: `apps/web/src/features/catalogue/domain/deck-card-view.test.ts`

- [ ] **Step 1:** Write failing unit tests in `deck-card-view.test.ts` for `filter: 'excluded'` and `parseDeckCardViewSearch({ filter: 'excluded' })`.
- [ ] **Step 2:** Update `DeckCardFilter`, `DECK_CARD_FILTERS`, and `deckCardMatchesFilter` in `deck-card-view.ts`.
- [ ] **Step 3:** Run `pnpm --filter @memox/web exec vitest run src/features/catalogue/domain/deck-card-view.test.ts` and verify PASS.

### Task 3: Add l10n messages for hide/show, toast, filter, and bulk actions

**Files:**
- Modify: `apps/web/src/l10n/messages/cards.ts`

- [ ] **Step 1:** Update `'card.list.excludedShort'` (`Đã ẩn` / `Hidden` / `숨김`) and add `'card.list.filterExcluded'`, `'card.list.hide'`, `'card.list.show'`, `'card.list.hiddenToast'`, `'card.list.shownToast'`, `'card.list.undo'`, `'card.bulk.hide'`, `'card.bulk.show'`, `'card.bulk.hidden'`, `'card.bulk.shown'` in `vi`, `en`, and `ko`.

### Task 4: Wire 1-tap hide/show with undo toast, dimmed row, filter, and bulk hide/show

**Files:**
- Modify: `apps/web/src/features/decks/hooks/use-bulk-card-actions.ts`
- Modify: `apps/web/src/features/decks/screens/use-deck-card-selection.ts`
- Modify: `apps/web/src/features/decks/ui/card-selection-bar.tsx`
- Modify: `apps/web/src/features/decks/ui/deck-card-list.tsx`
- Modify: `apps/web/src/features/decks/screens/deck-detail-screen.tsx`
- Test: `apps/web/src/features/decks/ui/deck-detail-view.test.tsx`
- Test: `apps/web/src/features/decks/screens/deck-detail-study-reflection.integration.test.tsx`

- [ ] **Step 1:** Add unit tests in `deck-detail-view.test.tsx` for 1-tap hide/show button, dimmed excluded row, `Đã ẩn` filter option, and bulk hide/show menu items.
- [ ] **Step 2:** Implement hook, selection bar, card row/list UI, and screen wiring.
- [ ] **Step 3:** Update & add integration test in `deck-detail-study-reflection.integration.test.tsx` covering 1-tap hide, undo toast, deck stat reflection, and `Đã ẩn` filter.
- [ ] **Step 4:** Run Vitest on all modified deck & catalogue tests and verify PASS.

### Task 5: Full verification

- [ ] **Step 1:** Run `pnpm --filter @memox/web run typecheck`, `pnpm --filter @memox/web run lint`, and `pnpm gate`.
