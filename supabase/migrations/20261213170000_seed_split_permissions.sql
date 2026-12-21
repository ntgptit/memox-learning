-- Split four permissions on the P5 design section 12 decision (Q7, 2026-12-12), before the routines move to the new codes:
--   users.manage -> users.edit, users.deactivate, users.delete, users.invite
--   exams.publish -> exams.publish (narrower), exams.delete, exams.reports.view
--   wallet.adjust -> wallet.coins.adjust, premium.grant (both super only, like wallet.adjust)
--   exams.templates.manage -> exams.templates.manage (narrower), exams.catalogue.manage
-- Every role gets a new permission exactly when it holds the one it is split from, so no gate answers differently.
-- users.manage and wallet.adjust are removed by 20261213170400 once no routine uses them.
-- Rollback: delete the nine new codes from role_permissions and permissions; restore the two descriptions below.

insert into public.permissions (code, module, super_only, description) values
  ('users.edit', 'users', false, 'Edit the profile of accounts'),
  ('users.deactivate', 'users', false, 'Deactivate and reactivate accounts'),
  ('users.delete', 'users', false, 'Delete accounts and their data'),
  ('users.invite', 'users', false, 'Invite accounts and send password resets'),
  ('exams.delete', 'exams', false, 'Delete and restore system exams'),
  ('exams.reports.view', 'exams', false, 'Read exam reports'),
  ('wallet.coins.adjust', 'wallet', true, 'Add or remove coins of accounts'),
  ('premium.grant', 'premium', true, 'Grant or revoke Premium'),
  ('exams.catalogue.manage', 'exams', false, 'Manage exam types, formats, frames and score scales');

update public.permissions set description = 'Publish and unpublish system exams' where code = 'exams.publish';
update public.permissions set description = 'Manage question group templates' where code = 'exams.templates.manage';

insert into public.role_permissions (role_code, permission_code)
select rp.role_code, s.new_code
from (values
  ('users.manage', 'users.edit'), ('users.manage', 'users.deactivate'), ('users.manage', 'users.delete'), ('users.manage', 'users.invite'),
  ('exams.publish', 'exams.delete'), ('exams.publish', 'exams.reports.view'),
  ('wallet.adjust', 'wallet.coins.adjust'), ('wallet.adjust', 'premium.grant'),
  ('exams.templates.manage', 'exams.catalogue.manage')
) as s(old_code, new_code)
join public.role_permissions rp on rp.permission_code = s.old_code
on conflict do nothing;
