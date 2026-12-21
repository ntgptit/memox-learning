# Phụ lục P5: bảng kê chỗ kiểm quyền (đối chiếu `main` 213389bfd, 2026-12-12)

Sinh từ `supabase/schemas/` (mọi routine gọi một hàm kiểm vai trò hoặc đọc `user_roles`). Cột "hôm nay" là hàm kiểm đang gọi; "quyền mới" là quyền sẽ thay ở 5a. Mọi quyền mới được cấp cho **đúng** các vai trò hệ thống mà hàm cũ cho qua (thiết kế §5).

| Miền | Routine | Hôm nay | Quyền mới | Ghi chú |
|---|---|---|---|---|
| admin | `fc_admin_get_dashboard_stats` | check_admin | dashboard.view |  |
| admin | `fc_admin_list_audit_logs` | check_admin | audit.view |  |
| admin | `fc_admin_list_client_log_accounts` | check_admin | logs.view |  |
| admin | `fc_admin_list_client_logs` | check_admin | logs.view |  |
| admin | `fc_admin_list_settings` | check_admin | settings.manage |  |
| admin | `fc_admin_set_setting` | check_admin | settings.manage |  |
| stories | `fc_stories_ban_commenter` | check_admin | stories.moderate |  |
| stories | `fc_stories_delete_chapter` | assert_content_editor | stories.edit |  |
| stories | `fc_stories_delete_story` | assert_content_editor | stories.edit |  |
| stories | `fc_stories_find_deck_cards` | assert_content_editor | stories.edit |  |
| stories | `fc_stories_get_chapter_editor` | assert_content_editor | stories.edit |  |
| stories | `fc_stories_get_story_editor` | assert_content_editor | stories.edit |  |
| stories | `fc_stories_list_comment_reports` | check_admin | stories.moderate |  |
| stories | `fc_stories_list_stories_editor` | assert_content_editor | stories.edit |  |
| stories | `fc_stories_moderate_comment` | check_admin | stories.moderate |  |
| stories | `fc_stories_move_chapter` | assert_content_editor | stories.edit |  |
| stories | `fc_stories_publish_draft_chapters` | assert_content_editor | stories.edit |  |
| stories | `fc_stories_save_chapter` | assert_content_editor | stories.edit |  |
| stories | `fc_stories_save_chapter_content` | assert_content_editor | stories.edit |  |
| stories | `fc_stories_save_story` | assert_content_editor | stories.edit |  |
| stories | `fc_stories_set_chapter_status` | assert_content_editor | stories.edit |  |
| stories | `fc_stories_set_story_decks` | assert_content_editor | stories.edit |  |
| stories | `fc_stories_set_story_illustration` | assert_content_editor | stories.edit |  |
| stories | `fc_stories_set_story_status` | assert_content_editor | stories.edit |  |
| stories | `fc_stories_set_term_disabled` | assert_content_editor | stories.edit |  |
| media | `fc_media_assert_media_actor` | media.check_actor_editor | media.manage | fc_media_assert_media_actor gates begin_upload, commit_publish, delete_asset, prepare_publish, unpublish_asset, assert_media_ticket (Edge Function media) |
| media | `fc_media_check_actor_upload_personal` | user_roles:teacher | teach.personal | raw role teacher; owner-of-exam branches unchanged |
| media | `fc_media_get_media_rules` | assert_content_editor | media.manage | fc_media_assert_media_actor gates begin_upload, commit_publish, delete_asset, prepare_publish, unpublish_asset, assert_media_ticket (Edge Function media) |
| media | `fc_media_list_media` | assert_content_editor | media.manage | fc_media_assert_media_actor gates begin_upload, commit_publish, delete_asset, prepare_publish, unpublish_asset, assert_media_ticket (Edge Function media) |
| media | `fc_media_list_media_page` | assert_content_editor | media.manage | fc_media_assert_media_actor gates begin_upload, commit_publish, delete_asset, prepare_publish, unpublish_asset, assert_media_ticket (Edge Function media) |
| media | `fc_media_resolve_asset` | media.check_actor_editor, user_roles:admin | media.manage + media.view_personal | editor branch → media.manage; the raw admin branch opens only avatars of other accounts (purpose = avatar; a personal file of a teacher stays owner-only, checked by the P5 matrix) → media.view_personal |
| content | `fc_content_archive_content_source` | assert_content_editor | taxonomy.manage |  |
| content | `fc_content_archive_content_tag` | assert_content_editor | taxonomy.manage |  |
| content | `fc_content_assert_curated_author` | check_admin | curated.manage | assert_curated_author gates 9 RPCs: delete_curated_card, get_curated_deck, import_curated_cards, list_curated_decks_editor, list_curated_decks_page, move_curated_deck, save_curated_card, save_curated_deck, set_curated_deck_status |
| content | `fc_content_delete_curated_deck` | check_admin | curated.manage | assert_curated_author gates 9 RPCs: delete_curated_card, get_curated_deck, import_curated_cards, list_curated_decks_editor, list_curated_decks_page, move_curated_deck, save_curated_card, save_curated_deck, set_curated_deck_status |
| content | `fc_content_list_content_sources` | assert_content_editor | taxonomy.manage |  |
| content | `fc_content_list_content_sources_page` | assert_content_editor | taxonomy.manage |  |
| content | `fc_content_list_content_tags` | assert_content_editor | taxonomy.manage |  |
| content | `fc_content_list_content_tags_page` | assert_content_editor | taxonomy.manage |  |
| content | `fc_content_save_content_source` | assert_content_editor | taxonomy.manage |  |
| content | `fc_content_save_content_tag` | assert_content_editor | taxonomy.manage |  |
| wallet | `fc_wallet_adjust_coins` | check_super_admin | wallet.adjust | super admin today |
| wallet | `fc_wallet_delete_coin_plan` | check_admin | plans.manage |  |
| wallet | `fc_wallet_get_user_wallet` | check_admin | wallet.view |  |
| wallet | `fc_wallet_grant_premium` | check_super_admin | wallet.adjust | super admin today |
| wallet | `fc_wallet_list_coin_plans_admin` | check_admin | plans.manage |  |
| wallet | `fc_wallet_list_coin_transactions` | check_admin | wallet.view |  |
| wallet | `fc_wallet_revoke_premium` | check_super_admin | wallet.adjust | super admin today |
| wallet | `fc_wallet_save_coin_plan` | check_admin | plans.manage |  |
| exams | `fc_exams_assert_exam_writable` | check_content_editor,assert_content_editor | exams.edit | system exam branch; gates assert_exam_authoring (14 RPCs), delete_exam, get_authoring, get_exam, list_trials, preview_exam, start_trial |
| exams | `fc_exams_create_exam` | check_teacher,assert_content_editor | exams.edit | teach.personal | system exam: exams.edit; personal exam: teach.personal |
| exams | `fc_exams_delete_exam` | check_admin | exams.publish |  |
| exams | `fc_exams_get_exam_report` | check_admin | exams.publish |  |
| exams | `fc_exams_get_exam_version` | assert_content_editor | exams.edit |  |
| exams | `fc_exams_list_exam_catalogue` | assert_content_editor | exams.edit |  |
| exams | `fc_exams_list_exams` | assert_content_editor | exams.edit |  |
| exams | `fc_exams_list_exams_page` | assert_content_editor | exams.edit |  |
| exams | `fc_exams_list_group_templates_manage` | assert_admin_role | exams.templates.manage |  |
| exams | `fc_exams_publish_exam` | check_admin | exams.publish |  |
| exams | `fc_exams_reopen_exam` | assert_content_editor | exams.edit |  |
| exams | `fc_exams_restore_exams` | check_admin | exams.publish |  |
| exams | `fc_exams_save_exam_format` | assert_admin_role | exams.templates.manage |  |
| exams | `fc_exams_save_exam_type` | assert_admin_role | exams.templates.manage |  |
| exams | `fc_exams_save_group_template_as_new` | assert_admin_role | exams.templates.manage |  |
| exams | `fc_exams_set_exam_vocabulary` | assert_content_editor | exams.edit |  |
| exams | `fc_exams_soft_delete_exams` | check_admin | exams.publish |  |
| exams | `fc_exams_unpublish_exam` | check_admin | exams.publish |  |
| exams | `fc_exams_update_group_template_text` | assert_admin_role | exams.templates.manage |  |
| classes | `fc_classes_check_create_class` | check_teacher | teach.personal |  |
| support | `fc_support_block_user` | support.check_agent | support.answer | through fc_support_check_agent (also the realtime.messages policies) |
| support | `fc_support_create_reply` | support.check_agent | support.answer | through fc_support_check_agent (also the realtime.messages policies) |
| support | `fc_support_hide_message` | support.check_agent | support.answer | through fc_support_check_agent (also the realtime.messages policies) |
| support | `fc_support_list_conversations` | support.check_agent | support.answer | through fc_support_check_agent (also the realtime.messages policies) |
| support | `fc_support_list_messages` | support.check_agent | support.answer | through fc_support_check_agent (also the realtime.messages policies) |
| support | `fc_support_mark_read` | support.check_agent | support.answer | through fc_support_check_agent (also the realtime.messages policies) |
| support | `fc_support_set_status` | support.check_agent | support.answer | through fc_support_check_agent (also the realtime.messages policies) |
| organizations | `fc_organizations_create_organization` | assert_admin_role | orgs.manage |  |
| organizations | `fc_organizations_get_org` | assert_admin_role | orgs.manage |  |
| organizations | `fc_organizations_get_org_assignment_results` | assert_admin_role | orgs.manage |  |
| organizations | `fc_organizations_list_organizations` | assert_admin_role | orgs.manage |  |
| organizations | `fc_organizations_rename_organization` | check_admin | orgs.manage | principal branch stays org_members (owner) |
| organizations | `fc_organizations_set_org_status` | assert_admin_role | orgs.manage |  |
| organizations | `fc_organizations_transfer_owner` | assert_admin_role | orgs.manage |  |
| accounts | `fc_accounts_deactivate_user` | assert_manage_account | users.manage + admins.manage | via assert_manage_account: target holding admin needs admins.manage (super admin today) |
| accounts | `fc_accounts_delete_user` | assert_manage_account | users.manage + admins.manage | via assert_manage_account: target holding admin needs admins.manage (super admin today) |
| accounts | `fc_accounts_get_account_by_email` | assert_admin_role | users.view |  |
| accounts | `fc_accounts_get_my_capabilities` | check_teacher | teach.personal |  |
| accounts | `fc_accounts_get_user` | check_admin, user_roles:super_admin | users.view | raw super_admin read only flags the super admin row (data, not a gate) |
| accounts | `fc_accounts_get_user_avatar` | check_admin | users.view |  |
| accounts | `fc_accounts_grant_role` | check_admin,check_super_admin, user_roles: | roles.assign + admins.manage | the admin role needs admins.manage (super admin today); super_admin never through the API |
| accounts | `fc_accounts_grant_role_by_email` | check_admin | roles.assign + admins.manage | the admin role needs admins.manage (super admin today); super_admin never through the API |
| accounts | `fc_accounts_grant_super_admin` | user_roles: | (none) | not a gate: migration-only grant; my own roles |
| accounts | `fc_accounts_list_my_roles` | user_roles: | (none) | not a gate: migration-only grant; my own roles |
| accounts | `fc_accounts_list_role_holders` | check_admin, user_roles: | users.view |  |
| accounts | `fc_accounts_list_roles` | check_admin, user_roles: | users.view |  |
| accounts | `fc_accounts_list_users` | check_admin, user_roles:super_admin | users.view | raw super_admin read only flags the super admin row (data, not a gate) |
| accounts | `fc_accounts_reactivate_user` | assert_manage_account | users.manage + admins.manage | via assert_manage_account: target holding admin needs admins.manage (super admin today) |
| accounts | `fc_accounts_record_admin_invite` | check_admin_invite | users.manage | via check_admin_invite (Edge Function admin-users, explicit actor) |
| accounts | `fc_accounts_record_password_reset` | assert_manage_account | users.manage + admins.manage | via assert_manage_account: target holding admin needs admins.manage (super admin today) |
| accounts | `fc_accounts_revoke_role` | check_admin,check_super_admin, user_roles:super_admin | roles.assign + admins.manage | the admin role needs admins.manage (super admin today); super_admin never through the API |
| accounts | `fc_accounts_update_user_profile` | assert_manage_account | users.manage + admins.manage | via assert_manage_account: target holding admin needs admins.manage (super admin today) |
| ads | `fc_ads_get_ad_config` | user_roles:admin | (role kept) | staff (admin, super_admin, editor) see no ads: a rule on roles, not a permission; question Q4 |
| ads | `fc_ads_list_ad_config` | check_admin | ads.manage |  |
| ads | `fc_ads_save_ad_account` | check_super_admin | ads.accounts.manage | super admin today |
| ads | `fc_ads_save_ad_placement` | check_admin | ads.manage |  |
| ads | `fc_ads_save_ad_unit` | check_super_admin | ads.accounts.manage | super admin today |
| questions | `fc_questions_notify_question_review_queue_trigger` | user_roles:admin | exams.publish | recipients of the review-queue notification (admins today) |
| accounts | `fc_accounts_guard_super_admin_implies_admin_trigger` | user_roles:super_admin | (role kept) | invariant on user_roles, unchanged |

## Ngoài `supabase/schemas` lúc lập bảng (P3, P4)

P3a (`fc_reference_*`) đã vào `main` (#794) và được đổi cổng ở 5a-2. P3b, P4b gộp sau thì: gộp `main` vào nhánh P5, `PERMISSION_MATRIX=record-new pnpm test:db` (cổng cũ), rồi đổi cổng theo bảng dưới; guard trong `test:db` đỏ tới khi đổi xong.

| Routine | Hôm nay | Quyền mới |
|---|---|---|
| `fc_reference_list_catalogue` (P3) | check_admin hoặc check_content_editor | catalogue.view |
| `fc_reference_save_language`, `_set_language_genders`, `_save_part_of_speech`, `_save_gender` (P3a) | check_admin | catalogue.manage |
| `fc_media_save_media_rule`, `fc_media_delete_media_rule` (P3b) | check_admin | catalogue.manage |
| `fc_admin_set_setting_details` (P3b) | check_admin | settings.manage |
| `fc_exams_save_frame`, `_delete_frame`, `_set_frame_status`, `_save_section_templates` (P4b, đã đổi ở 5a-2) | assert_admin_role | exams.templates.manage |
| `fc_exams_list_frames_manage` (P4b, đã đổi ở 5a-2) | assert_content_editor | exams.edit |

## Policy RLS

| Policy | Hôm nay | Quyền mới |
|---|---|---|
| `client_logs_admin_select` on `client_logs` | check_admin | logs.view |
| `roles_admin_select` on `roles` | check_admin | users.view |
| `user_roles_select` on `user_roles` | own rows or check_admin | own rows or users.view |
| `support_channels__select__agent`, `support_channels__insert__agent` on `realtime.messages` | fc_support_check_agent (= check_admin) | support.answer |

## Client (`apps/web/src`)

| Chỗ | Hôm nay | Sau 5b |
|---|---|---|
| `features/admin/domain/admin-nav.ts` (`roles` của từng trang), `features/admin/hooks/use-is-admin.ts` (`useAdminAccess`) | tên vai trò | quyền của từng trang (`fc_accounts_list_my_permissions`) |
| `features/auth/hooks/use-is-admin.ts` (`useIsAdmin`) dùng ở `exam-formats-screen.tsx:47`, `group-templates-screen.tsx:32`, `exams-screen.tsx:28`, `use-builder-site.ts:36`, `curated-deck-screen.tsx:59` | admin hoặc super admin | `usePermission(<quyền của màn>)` |
| `features/accounts/hooks/use-user-detail.ts` (`useIsSuperAdmin`) dùng ở `roles-screen.tsx:34`, `user-detail-screen.tsx:34` | RPC `fc_accounts_check_super_admin` | `admins.manage`, `wallet.adjust` |
| `features/accounts/domain/role-permissions.ts` (bảng quyền mô tả của trang Vai trò) | hằng trong code | đọc từ DB (`role_permissions`) |
| `features/accounts/domain/user-filter.ts` (`MANAGED_ROLES`, `NAMED_ROLES`), `ui/use-role-name.ts` | danh sách vai trò hệ thống cố định | thêm vai trò tuỳ chỉnh từ `roles` |

## Edge Function

| Function | Hôm nay | Quyền mới |
|---|---|---|
| `media` (gọi `fc_media_assert_media_actor`, `fc_media_check_actor_upload_personal`, `fc_media_resolve_asset`) | vai trò của actor | media.manage, teach.personal, media.view_personal (qua bản actor của hàm kiểm quyền) |
| `admin-users` (gọi `fc_accounts_check_admin_invite`) | admin, super admin | users.manage |
