-- users.manage and wallet.adjust are split (20261213170000) and no routine checks them any more (20261213170100, 170300).
-- A check of an unknown code raises 22023, so a routine left on them would fail loudly rather than let anyone through.
-- Rollback: re-insert the two rows of 20261213130100_seed_permissions.sql and their role_permissions.

delete from public.role_permissions where permission_code in ('users.manage', 'wallet.adjust');
delete from public.permissions where code in ('users.manage', 'wallet.adjust');
