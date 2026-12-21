-- The 28 permissions and the permissions of the four system roles (P5 5a-1, design section 5).
-- Each permission replaces one call of an old role check, so it goes to exactly the roles that check lets through today:
-- check_admin -> super_admin, admin; check_super_admin -> super_admin; check_content_editor -> super_admin, admin, editor; check_teacher -> teacher.
-- super_admin is listed in full even though it always also holds admin (trigger), so its set does not depend on that trigger.
-- Rollback: delete from public.role_permissions; delete from public.permissions.

insert into public.permissions (code, module, super_only, description) values
  ('dashboard.view', 'dashboard', false, 'See the admin overview'),
  ('audit.view', 'audit', false, 'Read the audit log of admin actions'),
  ('logs.view', 'logs', false, 'Read the error logs sent by devices'),
  ('settings.manage', 'settings', false, 'Read and change the system settings'),
  ('catalogue.view', 'catalogue', false, 'Read the shared catalogues'),
  ('catalogue.manage', 'catalogue', false, 'Change the shared catalogues and the media rules'),
  ('users.view', 'users', false, 'List and open accounts and their roles'),
  ('users.manage', 'users', false, 'Deactivate, delete, edit, invite accounts and send password resets'),
  ('roles.assign', 'roles', false, 'Grant and revoke roles other than admin'),
  ('roles.manage', 'roles', true, 'Create, edit and delete custom roles'),
  ('admins.manage', 'admins', true, 'Grant and revoke admin and manage accounts holding admin'),
  ('orgs.manage', 'orgs', false, 'Manage organizations'),
  ('support.answer', 'support', false, 'Answer the support inbox'),
  ('taxonomy.manage', 'taxonomy', false, 'Manage content tags and sources'),
  ('media.manage', 'media', false, 'Manage the system media library'),
  ('media.view_personal', 'media', false, 'Open the avatars of other accounts'),
  ('stories.edit', 'stories', false, 'Write and publish stories'),
  ('stories.moderate', 'stories', false, 'Moderate story comments'),
  ('curated.manage', 'curated', false, 'Manage curated decks'),
  ('exams.edit', 'exams', false, 'Write system exams and questions'),
  ('exams.publish', 'exams', false, 'Publish, unpublish, delete and restore exams; read exam reports'),
  ('exams.templates.manage', 'exams', false, 'Manage group templates, exam types and formats'),
  ('plans.manage', 'plans', false, 'Manage Premium plans'),
  ('wallet.view', 'wallet', false, 'Read the wallet and coin history of accounts'),
  ('wallet.adjust', 'wallet', true, 'Add or remove coins, grant or revoke Premium'),
  ('ads.manage', 'ads', false, 'Manage ad placements'),
  ('ads.accounts.manage', 'ads', true, 'Manage ad accounts and ad units'),
  ('teach.personal', 'teach', false, 'Personal classes, exams and media of a teacher');

insert into public.role_permissions (role_code, permission_code)
select r.role_code, p.code
from (values
  ('dashboard.view', 'SA'), ('audit.view', 'SA'), ('logs.view', 'SA'), ('settings.manage', 'SA'),
  ('catalogue.view', 'SAE'), ('catalogue.manage', 'SA'), ('users.view', 'SA'), ('users.manage', 'SA'),
  ('roles.assign', 'SA'), ('roles.manage', 'S'), ('admins.manage', 'S'), ('orgs.manage', 'SA'),
  ('support.answer', 'SA'), ('taxonomy.manage', 'SAE'), ('media.manage', 'SAE'), ('media.view_personal', 'SA'),
  ('stories.edit', 'SAE'), ('stories.moderate', 'SA'), ('curated.manage', 'SA'), ('exams.edit', 'SAE'),
  ('exams.publish', 'SA'), ('exams.templates.manage', 'SA'), ('plans.manage', 'SA'), ('wallet.view', 'SA'),
  ('wallet.adjust', 'S'), ('ads.manage', 'SA'), ('ads.accounts.manage', 'S'), ('teach.personal', 'T')
) as p(code, holders)
cross join lateral (values ('super_admin', 'S'), ('admin', 'A'), ('editor', 'E'), ('teacher', 'T')) as r(role_code, letter)
where strpos(p.holders, r.letter) > 0
on conflict do nothing;
