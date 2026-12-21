// Fake answers of the server RPCs behind the admin pages (M24 24.2l: SCR-A-DASHBOARD first), for `verify:screen --rpc admin --admin yes`: the
// backend is cut there, and the admin pages read the server only (docs/product/features/admin-platform.md ADM-ANA-01: aggregates computed by RPC).
// Data only, in the shape the app's readers parse (features/admin/data/dashboard-reader.ts). No number here is a rule of the app.

import { CONTENT_ANSWERS, CONTENT_EMPTY, CONTENT_LISTS } from './admin-content-fixture.mjs'
import { EBOOK_ANSWERS, EBOOK_EMPTY } from './admin-ebooks-fixture.mjs'
import { STORY_ANSWERS, STORY_EMPTY } from './admin-stories-fixture.mjs'
import { teachExamAnswer } from './teach-exam-rpc-fixture.mjs'

// 30 days up to the pinned clock of a run (2026-12-09): a working-week rhythm, quieter at weekends.
const DAILY = Array.from({ length: 30 }, (_, index) => {
  const day = new Date(Date.UTC(2026, 10, 10 + index))
  const weekend = day.getUTCDay() === 0 || day.getUTCDay() === 6
  const learners = (weekend ? 68 : 104) + ((index * 7) % 23)
  return { day: day.toISOString().slice(0, 10), sessions: learners * 3 + ((index * 11) % 17), active_learners: learners, new_cards: 80 + ((index * 13) % 40) }
})

const DASHBOARD = {
  computed_at: '2026-12-09T08:30:00Z',
  accounts_total: 1248,
  accounts_new_7d: 38,
  accounts_new_30d: 142,
  accounts_deactivated: 3,
  learners_active_today: 96,
  learners_active_7d: 412,
  learners_active_30d: 806,
  decks_total: 2310,
  cards_total: 48250,
  cards_new_30d: 3120,
  sessions_30d: 9870,
  device_errors_24h: 7,
  device_warnings_24h: 12,
  questions_in_review: 4,
  exams_draft: 2,
  support_waiting: 5,
  // ADM-101 (dashboard v2): the week before for the change against last week, exam and book activity, the rest of the queue, recent items.
  accounts_new_prev_7d: 31,
  learners_active_prev_7d: 389,
  sessions_7d: 2410,
  sessions_prev_7d: 2205,
  exam_attempts_7d: 318,
  exam_attempts_prev_7d: 342,
  ebook_reads_7d: 147,
  ebook_reads_prev_7d: 120,
  comments_reported: 3,
  exam_reports_open: 6,
  ebooks_draft: 2,
  media_draft: 9,
  recent_items: [
    { kind: 'exam', id: '00000000-0000-4000-8000-0000000e0001', title: 'TOPIK I — Đề luyện số 12 (Nghe và Đọc, bản sửa lỗi đáp án câu 7)', status: 'draft', updated_at: '2026-12-09T08:10:00Z' },
    { kind: 'ebook', id: '00000000-0000-4000-8000-0000000e0002', title: 'Tiếng Hàn tổng hợp 2', status: 'published', updated_at: '2026-12-09T07:45:00Z' },
    { kind: 'curated_deck', id: '00000000-0000-4000-8000-0000000e0003', title: 'Từ vựng TOPIK I', status: 'review', updated_at: '2026-12-09T06:20:00Z' },
    { kind: 'story', id: '00000000-0000-4000-8000-0000000e0004', title: 'Mùa hè ở Busan', status: 'draft', updated_at: '2026-12-08T22:05:00Z' },
    { kind: 'ebook', id: '00000000-0000-4000-8000-0000000e0005', title: 'Sơ cấp 1', status: 'draft', updated_at: '2026-12-08T15:30:00Z' },
    { kind: 'exam', id: '00000000-0000-4000-8000-0000000e0006', title: 'TOPIK II — Đề 3', status: 'published', updated_at: '2026-12-08T09:00:00Z' },
  ],
  daily: DAILY,
}

// The accounts of SCR-A-USERS and SCR-A-USER: names long and short, one without a name, one deactivated, the super admin, a never-signed-in one.
export const USER_ID = '00000000-0000-4000-8000-0000000a0001'
const NAMES = ['Nguyễn Thị Lan', 'Trần Minh', null, 'Lê Hà Linh', 'Phạm Quốc Tuấn Anh Nguyễn Hoàng', 'Đỗ Ngọc', 'Vũ Bình', 'Hoàng Mai', 'Bùi Khoa', 'Admin', 'Ngô Phúc', 'Dương Vy']
const USERS = NAMES.map((name, index) => ({
  id: index === 0 ? USER_ID : `00000000-0000-4000-8000-0000000a${String(index + 1).padStart(4, '0')}`,
  email: index === 9 ? 'administrator@memox.app' : `user${index + 1}@example.com`,
  display_name: name,
  native_language_id: null,
  learning_goal: null,
  created_at: `2026-${index < 6 ? '11' : '10'}-${String(28 - index * 2).padStart(2, '0')}T03:00:00Z`,
  last_sign_in_at: index === 5 ? null : `2026-12-0${(index % 8) + 1}T08:15:00Z`,
  status: index === 2 ? 'unconfirmed' : index === 7 ? 'deactivated' : 'active',
  roles: index === 0 ? ['editor'] : index === 3 ? ['teacher'] : index === 9 ? ['admin'] : [],
  is_super_admin: index === 9,
}))
// The wallet and the coin ledger of an account on SCR-A-USER (24.2t): Premium for a while, three lines (a credit, a purchase, a debit with a long reason).
const WALLET = [{ balance: 1250, premium_until: '2027-01-09T00:00:00Z', is_lifetime: false, is_premium: true }]
const COIN_LEDGER = [
  { id: 3, kind: 'admin_debit', delta: -50, balance_after: 1250, reason: 'Trừ lại phần nạp nhầm hôm thứ Hai, theo yêu cầu của bộ phận hỗ trợ', duration_days: null, actor_email: 'admin@memox.app', created_at: '2026-12-08T09:30:00Z' },
  { id: 2, kind: 'plan_purchase', delta: -300, balance_after: 1300, reason: null, duration_days: 30, actor_email: null, created_at: '2026-12-09T02:00:00Z' },
  { id: 1, kind: 'admin_credit', delta: 1600, balance_after: 1600, reason: 'Quà tặng thành viên mới', duration_days: null, actor_email: 'admin@memox.app', created_at: '2026-12-01T08:00:00Z' },
]

const USER_DETAIL = { deactivated_at: null, deactivation_reason: null, deck_count: 12, card_count: 1480, session_count: 96, last_study_at: '2026-12-08T13:00:00Z' }

// The organisations of SCR-A-ORGS and SCR-A-ORG: one long name, one suspended, one whose owner is gone (no active owner).
export const ORG_ID = '00000000-0000-4000-8000-0000000b0001'
const ORG_NAMES = ['Trung tâm Hàn ngữ Sao Mai', 'Học viện Ngoại ngữ Bình Minh chi nhánh Thủ Đức', 'Lớp cô Lan', 'Trung tâm TOPIK Hà Nội', 'Hàn ngữ Ánh Dương']
const ORGS = ORG_NAMES.map((name, index) => ({
  id: index === 0 ? ORG_ID : `00000000-0000-4000-8000-0000000b${String(index + 1).padStart(4, '0')}`,
  name,
  status: index === 3 ? 'suspended' : 'active',
  created_at: `2026-${String(9 + (index % 3)).padStart(2, '0')}-0${index + 1}T03:00:00Z`,
  member_count: [14, 32, 3, 9, 6][index],
  owners: index === 2 ? [] : [{ user_id: USERS[index].id, email: USERS[index].email, display_name: USERS[index].display_name }],
  has_active_owner: index !== 2,
}))
const ORG_DETAIL = {
  members: [
    { user_id: USERS[0].id, display_name: USERS[0].display_name, email: USERS[0].email, role: 'owner', status: 'active', joined_at: '2026-09-01T03:00:00Z', class_create: true, library_view: true },
    ...USERS.slice(1, 6).map((user, index) => ({ user_id: user.id, display_name: user.display_name, email: user.email, role: 'teacher', status: 'active', joined_at: `2026-09-1${index}T03:00:00Z`, class_create: index % 2 === 0, library_view: index < 2 })),
  ],
  classes: [
    { id: 'c1', name: 'Lớp Sơ cấp 2A', student_count: 18, archived_at: null, assignments: [{}, {}, {}] },
    { id: 'c2', name: 'Luyện thi TOPIK II tối thứ Ba', student_count: 24, archived_at: null, assignments: [{}] },
    { id: 'c3', name: 'Lớp hè 2025', student_count: 9, archived_at: '2025-09-01T00:00:00Z', assignments: [] },
  ],
  exams: [
    { id: 'e1', code: 'SM-R-05', title: 'Đề luyện tập 05, phần Đọc', status: 'published', archived_at: null, updated_at: '2026-12-02T03:00:00Z' },
    { id: 'e2', code: 'SM-L-06', title: 'Đề luyện tập 06, phần Nghe', status: 'draft', archived_at: null, updated_at: '2026-12-08T03:00:00Z' },
  ],
}

// The roles of SCR-A-ROLES, most powerful first, and their holders (the accounts above that hold each).
// `--admin yes`: the permissions of a super admin (every one but teach.personal, supabase/migrations/20261213130100_seed_permissions.sql split by 20261213170000,
// roles.manage given to admin by 20261213180100), as the fixture also answers fc_accounts_check_super_admin true: the admin pages, and the super admin's controls
// on an account and its wallet (P5 5b). One custom role (P5 5c) for the Roles page and the role form.
export const SUPER_ADMIN_PERMISSIONS = ['dashboard.view', 'audit.view', 'logs.view', 'settings.manage', 'catalogue.view', 'catalogue.manage', 'users.view',
  'users.edit', 'users.deactivate', 'users.delete', 'users.invite', 'roles.assign', 'roles.manage', 'admins.manage', 'orgs.manage', 'support.answer',
  'taxonomy.manage', 'media.manage', 'media.view_personal', 'stories.edit', 'stories.moderate', 'curated.manage', 'exams.edit', 'exams.publish', 'exams.delete',
  'exams.reports.view', 'exams.templates.manage', 'exams.catalogue.manage', 'plans.manage', 'wallet.view', 'wallet.coins.adjust', 'premium.grant', 'ads.manage',
  'ads.accounts.manage']
const SUPER_ONLY = new Set(['admins.manage', 'wallet.coins.adjust', 'premium.grant', 'ads.accounts.manage'])
export const CUSTOM_ROLE_CODE = 'custom_5e1a9c20'
const ROLE_PERMISSIONS = {
  super_admin: SUPER_ADMIN_PERMISSIONS,
  admin: SUPER_ADMIN_PERMISSIONS.filter((code) => !SUPER_ONLY.has(code)),
  editor: ['catalogue.view', 'taxonomy.manage', 'media.manage', 'stories.edit', 'exams.edit'],
  teacher: ['teach.personal'],
  [CUSTOM_ROLE_CODE]: ['catalogue.view', 'curated.manage', 'stories.edit'],
}
const ROLES = [
  { code: 'super_admin', name: 'Super admin', description: '', is_system: true, holder_count: 1 },
  { code: 'admin', name: 'Admin', description: '', is_system: true, holder_count: 2 },
  { code: 'editor', name: 'Editor', description: '', is_system: true, holder_count: 4 },
  { code: 'teacher', name: 'Teacher', description: '', is_system: true, holder_count: 12 },
  { code: CUSTOM_ROLE_CODE, name: 'Biên tập bộ thẻ và truyện', description: 'Sửa bộ thẻ tuyển chọn và truyện; không đụng tới đề thi hay tài khoản.', is_system: false, holder_count: 2 },
]
const holdersOf = (role) => {
  const holders = role === 'admin' ? [USERS[9], USERS[0]] : role === 'super_admin' ? [USERS[9]] : role === 'editor' ? USERS.slice(0, 4) : role === CUSTOM_ROLE_CODE ? USERS.slice(4, 6) : USERS.slice(0, 12)
  return holders.map((user, index) => ({ user_id: user.id, email: user.email, display_name: user.display_name, granted_at: `2026-11-${String(20 - index).padStart(2, '0')}T03:00:00Z`, total: holders.length }))
}

// The audit log of SCR-A-AUDIT: role, account and content changes, one by the system (no actor).
const AUDIT = [
  { action: 'role.granted', target_type: 'user', target_id: USERS[0].id, before: null, after: { role: 'editor' }, reason: null },
  { action: 'user.deactivated', target_type: 'user', target_id: USERS[7].id, before: { status: 'active' }, after: { status: 'deactivated' }, reason: 'Gửi tin rác trong lớp' },
  { action: 'user.profile_updated', target_type: 'user', target_id: USERS[4].id, before: { display_name: 'Tuấn Anh' }, after: { display_name: USERS[4].display_name }, reason: null },
  { action: 'content.deck_created', target_type: 'deck', target_id: 'd0000001-aaaa', before: null, after: { name: 'TOPIK I: 800 từ' }, reason: null },
  { action: 'setting.changed', target_type: 'setting', target_id: null, before: { value: 20 }, after: { value: 30 }, reason: null },
  { action: 'role.revoked', target_type: 'user', target_id: USERS[3].id, before: { role: 'teacher' }, after: null, reason: 'Nghỉ dạy' },
  { action: 'user.invited', target_type: 'user', target_id: USERS[5].id, before: null, after: { email: USERS[5].email }, reason: null },
].map((entry, index) => ({ id: 900 - index, occurred_at: `2026-12-0${9 - index}T0${index}:15:00Z`, actor_id: index === 4 ? null : USERS[9].id, actor_email: index === 4 ? null : USERS[9].email, ...entry }))

// The device logs of SCR-A-LOGS: three accounts, and the lines of the first (one offline, one with a stack, two app versions).
const LOG_ACCOUNTS = [0, 1, 3].map((index, place) => ({ owner_id: USERS[index].id, email: USERS[index].email, entries: [14, 3, 1][place], devices: [['Android|app', 'Windows|Edge'], ['iOS|Safari'], ['macOS|Chrome']][place], last_received_at: `2026-12-09T0${8 - place}:30:00Z` }))
const LOG_LINES = [
  { level: 'error', logger: 'sync', message: 'Upload failed: 503 from PowerSync while sending 12 changes', details: 'Error: 503 Service Unavailable\n    at upload (supabase-connector.ts:142)\n    at drain (upload-queue.ts:58)', device: 'Android|app', app_version: '2.4.1', context: { path: '/study', online: true } },
  { level: 'warn', logger: 'study', message: 'Session snapshot older than the deck, resumed from the start', details: null, device: 'Android|app', app_version: '2.4.1', context: { path: '/study/session', online: false } },
  { level: 'error', logger: 'audio', message: 'Could not play the pronunciation (NotAllowedError)', details: 'NotAllowedError: play() failed because the user didn\'t interact with the document first.', device: 'Windows|Edge', app_version: '2.4.0', context: { path: '/decks/d1', online: true } },
  { level: 'warn', logger: 'sync', message: 'Reconnected after 3 attempts', details: null, device: 'Windows|Edge', app_version: '2.4.0', context: { path: '/', online: true } },
].map((entry, index) => ({ id: `log-${index + 1}`, received_at: `2026-12-09T08:${String(30 - index * 7).padStart(2, '0')}:00Z`, occurred_at: `2026-12-09T08:${String(29 - index * 7).padStart(2, '0')}:58Z`, device_id: 'dev-1', owner_id: USERS[0].id, session_id: 's1', ...entry }))

// The issues of SCR-A-LOG-ISSUES (fc_admin_list_client_log_issues), in the order the server gives: a regressed one, a new one with a long message, an open one.
const LOG_ISSUES = [
  { fingerprint: 'a1'.repeat(16), logger: 'sync', level: 'error', sample_message: 'Upload failed: 503 from PowerSync while sending 12 changes', sample_details: 'Error: 503 Service Unavailable\n    at upload (supabase-connector.ts:142)', lines: 41, sessions: 9, owners: 3, devices: 5, daily: [2, 0, 4, 9, 11, 6, 9], is_new: false, is_regressed: true, status: 'resolved', defect_id: '2026-12-18-upload-error-relayed-as-non-error-rejection', note: null, envs: ['production'], app_versions: ['2.4.0', '2.4.1'] },
  { fingerprint: 'b2'.repeat(16), logger: 'exam-read', level: 'error', sample_message: 'reading the exams listed on the home page failed because the local result already had a row with the same id after a second sign-in on this device', sample_details: 'Error: UNIQUE constraint failed: ps_data__exam_results.id', lines: 8, sessions: 7, owners: 2, devices: 2, daily: [0, 0, 0, 0, 0, 3, 5], is_new: true, is_regressed: false, status: 'open', defect_id: null, note: null, envs: ['production', 'preview'], app_versions: ['2.4.1'] },
  { fingerprint: 'c3'.repeat(16), logger: 'permissions', level: 'warn', sample_message: 'reading my permissions is slow', sample_details: null, lines: 5, sessions: 5, owners: 1, devices: 1, daily: [1, 1, 0, 1, 0, 1, 1], is_new: false, is_regressed: false, status: 'acknowledged', defect_id: null, note: 'Watching after M39.8', envs: ['production'], app_versions: ['2.4.1'] },
].map((issue) => ({ pattern: `${issue.logger} · ${issue.sample_message} · `, first_seen: '2026-12-03T02:00:00Z', last_seen: '2026-12-09T08:20:00Z', ...issue }))

// The hourly bars of SCR-A-LOGS (fc_admin_get_client_logs_histogram): hours counted from the start of the window the page asks for, so the bars
// land inside its last 24 hours whatever the clock of the run; one busy hour holds more problems than one page of the list.
const LOG_HISTOGRAM_HOURS = [
  { after: 6, errors: 2, warnings: 1 },
  { after: 18, errors: 64, warnings: 21 },
  { after: 22, errors: 3, warnings: 5 },
  { after: 23, errors: 1, warnings: 0 },
]

function logHistogramOf(body) {
  const from = Date.parse(body.p_from ?? '')
  if (!Number.isFinite(from)) return []
  return LOG_HISTOGRAM_HOURS.map((hour) => ({ hour_start: new Date(from + hour.after * 3_600_000).toISOString(), errors: hour.errors, warnings: hour.warnings }))
}

// The settings of SCR-A-SETTINGS: flags, numbers and a text, the app's and the internal ones.
const SETTINGS = [
  { key: 'support.chat_enabled', value_type: 'boolean', value: true, default_value: false, description: 'Bật khung trò chuyện hỗ trợ trong ứng dụng.', is_public: true },
  { key: 'study.new_cards_per_day_default', value_type: 'number', value: 20, default_value: 20, description: 'Số thẻ mới mỗi ngày cho người học chưa tự đặt.', is_public: true },
  { key: 'exams.mock_enabled', value_type: 'boolean', value: false, default_value: false, description: 'Cho người học làm đề thi thử có tính giờ.', is_public: true },
  { key: 'invites.per_hour_limit', value_type: 'number', value: 30, default_value: 30, description: 'Số lời mời một quản trị viên gửi được mỗi giờ.', is_public: false },
  { key: 'mail.sender_name', value_type: 'string', value: 'MemoX', default_value: 'MemoX', description: 'Tên người gửi trong e-mail mời và đặt lại mật khẩu.', is_public: false },
].map((row) => ({ ...row, updated_at: '2026-12-01T03:00:00Z' }))

// The Premium plans of SCR-A-COIN-PLANS: a month, a year, a lifetime one off sale.
const COIN_PLANS = [
  { id: 'cp1', code: 'premium_30', name: 'Tháng', price_coins: 300, duration_days: 30, is_active: true, sort_order: 1, purchase_count: 48 },
  { id: 'cp2', code: 'premium_365', name: 'Năm', price_coins: 2400, duration_days: 365, is_active: true, sort_order: 2, purchase_count: 17 },
  { id: 'cp3', code: 'premium_lifetime', name: 'Trọn đời (thử nghiệm)', price_coins: 5000, duration_days: null, is_active: false, sort_order: 3, purchase_count: 2 },
  // A plan made by mistake that nobody bought: the only one with Xoá (COIN-22), so SCR-A-COIN-PLAN-DELETE can be opened by a click.
  { id: 'cp4', code: 'premium_7_draft', name: 'Tuần (tạo nhầm, chưa bán)', price_coins: 90, duration_days: 7, is_active: false, sort_order: 4, purchase_count: 0 },
].map((row) => ({ ...row, updated_at: '2026-12-01T03:00:00Z' }))

// The support inbox of SCR-A-SUPPORT-INBOX and one conversation: waiting, answered, closed, one person blocked for good.
export const SUPPORT_ID = '00000000-0000-4000-8000-0000000c0001'
const CONVERSATIONS = [
  { id: SUPPORT_ID, user: USERS[0], status: 'open', last_message_at: '2026-12-09T08:30:00Z', last_message_by: 'user', blocked_until: null, unread_count: 2, preview: 'Em không đồng bộ được bộ thẻ trên điện thoại, máy báo lỗi 503.' },
  { id: '00000000-0000-4000-8000-0000000c0002', user: USERS[4], status: 'waiting_user', last_message_at: '2026-12-08T14:10:00Z', last_message_by: 'agent', blocked_until: null, unread_count: 0, preview: 'Bạn thử đăng xuất rồi vào lại nhé.' },
  { id: '00000000-0000-4000-8000-0000000c0003', user: USERS[2], status: 'closed', last_message_at: '2026-12-05T09:00:00Z', last_message_by: 'user', blocked_until: 'infinity', unread_count: 0, preview: 'Cảm ơn ạ.' },
].map(({ user, ...row }) => ({ ...row, user_id: user.id, display_name: user.display_name, email_masked: `${user.email[0]}***@${user.email.split('@')[1]}` }))
const SUPPORT_MESSAGES = [
  { id: 'sm1', sender_kind: 'user', body: 'Chào đội hỗ trợ, em không đồng bộ được bộ thẻ trên điện thoại.', created_at: '2026-12-09T08:20:00Z' },
  { id: 'sm2', sender_kind: 'system', system_event: 'received', body: null, created_at: '2026-12-09T08:20:01Z' },
  { id: 'sm3', sender_kind: 'agent', sender_name: 'Admin', body: 'Chào bạn, bạn đang dùng bản ứng dụng nào?', created_at: '2026-12-09T08:24:00Z' },
  { id: 'sm4', sender_kind: 'user', body: 'Bản 2.4.1 ạ. Máy báo lỗi 503.', created_at: '2026-12-09T08:30:00Z' },
].map((row) => ({ conversation_id: SUPPORT_ID, sender_id: null, sender_name: null, system_event: null, hidden_at: null, hidden_reason: null, ...row }))

// The system exams of SCR-A-EXAMS (24.2o): drafts, live ones (one being edited for its next version), a deleted one, both kinds, a long title.
// The exam pages read one of them (ADMIN_EXAM_ID) through the teacher fixture's exam, as a system exam (personal false).
export const ADMIN_EXAM_ID = '00000000-0000-4000-8000-0000000e8001'
const EXAM_ROWS = [
  ['Đề luyện Nghe tuần 6', 'topik-i-nghe-06', 'draft', 'practice', 'TOPIK I', 2, null, 0, null],
  ['TOPIK II 제102회 읽기 (đề thi thật, bản soạn lại có lời giải chi tiết từng câu)', 'topik-ii-102-doc', 'published', 'test', 'TOPIK II', 18, 2, 2, null],
  ['TOPIK I 제91회 듣기', 'topik-i-91-nghe', 'draft', 'test', 'TOPIK I', 14, 1, 1, null],
  ['Luyện đọc biển báo', 'luyen-bien-bao', 'published', 'practice', 'TOPIK I', 6, 1, 1, null],
  ['Đề nháp cũ', 'de-nhap-cu', 'draft', 'practice', 'TOPIK I', 3, null, 0, '2026-12-03T02:00:00Z'],
  ['TOPIK II 제96회 듣기', 'topik-ii-96-nghe', 'published', 'test', 'TOPIK II', 20, 3, 3, null],
  ['Đề mới chưa có nhóm', 'de-moi-trong', 'draft', 'practice', 'TOPIK I', 0, null, 0, null],
  ['Đề luyện Đọc tuần 6', 'topik-i-doc-06', 'draft', 'practice', 'TOPIK I', 1, null, 0, null],
]
const EXAMS = EXAM_ROWS.map(([title, code, status, kind, format, groups, live, versions, deleted], index) => ({
  id: index === 0 ? ADMIN_EXAM_ID : `00000000-0000-4000-8000-0000000e${String(8001 + index)}`,
  code, title, status, kind, format_name: format, blueprint_id: `b-${code}`, blueprint_version: 1, group_count: groups, live_version: live, version_count: versions,
  updated_at: `2026-12-0${9 - index}T03:00:00Z`, deleted_at: deleted,
}))
/** The exams one page of the table holds: the server's search (title or code), state and kind filters; a search nothing matches is the empty state. */
function examsPage(body) {
  const search = (body.p_search ?? '').toLowerCase()
  const state = (exam) => (exam.deleted_at !== null ? 'deleted' : exam.live_version !== null ? 'live' : 'draft')
  const rows = EXAMS.filter((exam) => (search === '' || exam.title.toLowerCase().includes(search) || exam.code.includes(search)) && (body.p_state == null ? exam.deleted_at === null : state(exam) === body.p_state) && (body.p_kind == null || exam.kind === body.p_kind))
  return rows.slice(body.p_offset ?? 0, (body.p_offset ?? 0) + (body.p_limit ?? 20)).map((row) => ({ ...row, total: rows.length }))
}
/** The exam the page opens with no group yet (SCR-A-EXAM, state empty: created empty, 24.2q). */
export const EMPTY_EXAM_ID = EXAMS[6].id
/** The reading draft (Đề luyện Đọc tuần 6): one template group with a passage and its picture, its first question unanswered, so `?write=true` opens it (24.2q). */
export const READING_EXAM_ID = EXAMS[7].id
/** The teacher fixture's exam read as the system exam `id` (ADMIN_EXAM_ID unless named): that row's id, code and title. */
const asSystemExam = (answer, id = ADMIN_EXAM_ID) => {
  const row = EXAMS.find((exam) => exam.id === id) ?? EXAMS[0]
  return { ...answer, exam: { ...answer.exam, id: row.id, code: row.code, title: row.title, ...(answer.exam.personal === undefined ? {} : { personal: false }) } }
}
/** A system exam's groups are made from the frame's templates (fc_exams_apply_group_templates): each carries its template, so it opens the step-by-step flow. */
const withTemplates = (authoring) => ({
  ...authoring,
  groups: authoring.groups.map((group, index) => {
    const template = TEMPLATE_GROUPS[index]
    return template === undefined
      ? group
      : { ...group, template_group_id: template.id, template: { label: template.label, question_count: template.question_count, has_passage: template.has_passage, has_passage_image: template.has_passage_image, has_transcript: template.has_transcript, question_content: template.question_content, instruction: template.instruction } }
  }),
})

// The frames a new exam follows (SCR-A-NEW-EXAM) and their template groups (SCR-A-GROUP-TEMPLATES): TOPIK I listening and reading, TOPIK II
// listening with two editions. Sample content: the app reads every count from here, none is a rule of it.
const frame = (blueprint, level, levelName, skill, edition, questions, seconds, score, groups) => ({
  blueprint_id: blueprint, edition, type_code: 'topik', type_name: 'TOPIK', level_code: level, level_name: levelName, delivery: 'pbt', skill, question_count: questions, duration_seconds: seconds, max_score: score, group_count: groups,
})
const FRAMES = [
  frame('b-topik-i-listening', 'topik-i', 'TOPIK I', 'listening', null, 30, 2400, 100, 4),
  frame('b-topik-i-reading', 'topik-i', 'TOPIK I', 'reading', null, 40, 3600, 100, 3),
  frame('b-topik-ii-listening-83', 'topik-ii', 'TOPIK II', 'listening', '83–', 50, 3600, 100, 3),
  frame('b-topik-ii-listening-35', 'topik-ii', 'TOPIK II', 'listening', '35–82', 50, 3600, 100, 3),
]
/** The exam types and formats (SCR-A-EXAM-FORMATS): TOPIK with three formats (one out of use), an exam type with a long name and no format yet. */
const EXAM_CATALOGUE = {
  types: [
    { id: 'et-topik', code: 'topik', name: 'TOPIK', sort_order: 1, active: true, format_count: 3 },
    { id: 'et-long', code: 'kiip', name: 'Chương trình Hội nhập xã hội Hàn Quốc (KIIP) dành cho người nước ngoài', sort_order: 2, active: false, format_count: 0 },
  ],
  formats: [
    { id: 'ef-1', type_id: 'et-topik', code: 'topik-i', level_code: 'i', level_name: 'TOPIK I', delivery: 'pbt', name: 'TOPIK I (PBT)', active: true, frame_count: 4, exam_count: 12 },
    { id: 'ef-2', type_id: 'et-topik', code: 'topik-ii', level_code: 'ii', level_name: 'TOPIK II', delivery: 'pbt', name: 'TOPIK II (PBT)', active: true, frame_count: 4, exam_count: 27 },
    { id: 'ef-3', type_id: 'et-topik', code: 'topik-ii', level_code: 'ii', level_name: 'TOPIK II', delivery: 'ibt', name: 'TOPIK II (IBT)', active: false, frame_count: 0, exam_count: 0 },
  ],
}
/** The frames of SCR-A-EXAM-FRAMES: a TOPIK II paper reading frame in use, a draft of its next version, a retired listening one, and a TOPIK I reading frame (no listening frame, for the filtered-empty state). */
const frameRow = (id, change) => ({
  id, format_id: 'ef-2', format_code: 'topik-ii', format_name: 'TOPIK II (PBT)', delivery: 'pbt', type_name: 'TOPIK', level_name: 'TOPIK II', version: 1,
  status: 'active', edition: '83–', effective_from: '2026-11-20', regulation_note: '', skill: 'reading', question_count: 50, duration_seconds: 4200,
  max_score: 100, first_number: 1, points: null, bands: [{ level: 0, min_total: 0 }, { level: 3, min_total: 40 }, { level: 4, min_total: 50 }, { level: 5, min_total: 63 }, { level: 6, min_total: 77 }],
  section_id: `s-${id}`, group_count: 19, consistent: true, exam_count: 27, published_count: 12, ...change,
})
const FRAMES_MANAGE = [
  frameRow('fr-1', {}),
  frameRow('fr-2', { version: 4, status: 'draft', duration_seconds: 4500, exam_count: 0, published_count: 0, consistent: false, group_count: 18 }),
  frameRow('fr-3', { version: 2, status: 'retired', skill: 'listening', edition: '35–64', duration_seconds: 3600, group_count: 20, exam_count: 3, published_count: 3 }),
  frameRow('fr-4', { format_id: 'ef-1', format_code: 'topik-i', format_name: 'TOPIK I (PBT)', level_name: 'TOPIK I', question_count: 40, duration_seconds: 3600, bands: [{ level: 0, min_total: 0 }, { level: 1, min_total: 40 }, { level: 2, min_total: 60 }], group_count: 16, exam_count: 12, published_count: 6 }),
]
const TEMPLATE_GROUPS = [
  { id: 't-1', label: '1～4', first_question: 1, question_count: 4, instruction: '※ [1～4] 다음을 듣고 물음에 맞는 대답을 고르십시오.', has_passage: false, has_passage_image: false, has_transcript: true, question_content: 'text', option_kind: 'text', option_columns: 2, prompt_mode: 'hidden', skill: 'listening', used_by: 6, consistent: true },
  { id: 't-2', label: '5～6', first_question: 5, question_count: 2, instruction: '※ [5～6] 다음을 듣고 이어지는 말을 고르십시오.', has_passage: false, has_passage_image: false, has_transcript: true, question_content: 'text', option_kind: 'text', option_columns: 2, prompt_mode: 'hidden', skill: 'listening', used_by: 6, consistent: true },
  { id: 't-3', label: '7～10', first_question: 7, question_count: 4, instruction: '※ [7～10] 여기는 어디입니까? 알맞은 것을 고르십시오.', has_passage: false, has_passage_image: false, has_transcript: true, question_content: 'text', option_kind: 'text', option_columns: 4, prompt_mode: 'hidden', skill: 'listening', used_by: 2, consistent: true },
  { id: 't-4', label: '15～16', first_question: 15, question_count: 2, instruction: '※ [15～16] 다음을 듣고 가장 알맞은 그림을 고르십시오.', has_passage: false, has_passage_image: false, has_transcript: true, question_content: 'text', option_kind: 'image', option_columns: 2, prompt_mode: 'hidden', skill: 'listening', used_by: 0, consistent: false },
  { id: 't-5', label: '40～42', first_question: 40, question_count: 3, instruction: '※ [40～42] 다음을 읽고 맞지 않는 것을 고르십시오.', has_passage: true, has_passage_image: true, has_transcript: false, question_content: 'text', option_kind: 'text', option_columns: 1, prompt_mode: 'hidden', skill: 'reading', used_by: 1, consistent: true },
]

// The report of ADMIN_EXAM_ID (SCR-A-EXAM-REPORT): the live version with handed-in attempts (one question hard), an older one nobody handed in.
// Any other exam has no published version (the empty state).
const REPORT = [
  { version_id: 'v-2', version: 2, unpublished_at: null, attempts: 48, finished: 41, mock_finished: 29, practice_finished: 12, average_score: 71.4, best_score: 96, first_number: 1,
    questions: { q1: { answered: 41, correct: 37 }, q2: { answered: 40, correct: 31 }, q3: { answered: 38, correct: 14 }, q4: { answered: 12, correct: 9 } } },
  { version_id: 'v-1', version: 1, unpublished_at: '2026-12-05T02:00:00Z', attempts: 3, finished: 0, mock_finished: 0, practice_finished: 0, average_score: null, best_score: null, first_number: 1, questions: {} },
]

// The reading exam's one group: TOPIK I [40～42] (a notice to read, its picture, three statements to judge), made from template t-5.
const READING_FRAME = { format_code: 'topik-i', format_name: 'TOPIK I', skill: 'reading', question_count: 40, duration_seconds: 3600, max_score: 100, points: null }
const readingQuestion = (id, number, options, correct) => ({ id, number, type: 'mcq', prompt: '', stem_boxes: [], media: null, points: 3, options: options.map((body) => ({ body, media: null })), correct, accepted: null, explanation: '', tag_ids: [] })
const READING_GROUP = {
  id: 'g-r1', template_group_id: 't-5', position: 1, first_number: 40,
  template: { label: '40～42', question_count: 3, has_passage: true, has_passage_image: true, has_transcript: false, question_content: 'text', instruction: '※ [40～42] 다음을 읽고 맞지 않는 것을 고르십시오.' },
  instruction: '※ [40～42] 다음을 읽고 맞지 않는 것을 고르십시오.', example: null,
  body: '강릉 시립 도서관 겨울 방학 독서 교실\n기간: 1월 6일(월)～1월 31일(금), 오전 10시～12시\n대상: 초등학생 (선착순 20명)\n신청: 도서관 홈페이지 또는 1층 안내 데스크\n※ 참가비는 없습니다. 책은 도서관에서 빌려 드립니다.',
  transcript: '', media: { id: 'm-i1', name: 'doc-40-42-thong-bao-thu-vien.png', kind: 'image', status: 'draft' }, audio_start_ms: null,
  option_kind: 'text', option_columns: 1, prompt_mode: 'hidden', source_id: null,
  questions: [
    readingQuestion('q-r40', 40, ['독서 교실은 한 달 동안 합니다.', '초등학생만 신청할 수 있습니다.', '돈을 내고 참가합니다.', '책을 가지고 가지 않아도 됩니다.'], null),
    readingQuestion('q-r41', 41, ['오전에 수업을 합니다.', '홈페이지에서 신청할 수 있습니다.', '스무 명까지 신청할 수 있습니다.', '토요일에도 수업이 있습니다.'], 4),
    readingQuestion('q-r42', 42, ['도서관 1층에서 신청할 수 있습니다.', '방학 동안 하는 교실입니다.', '오후 두 시에 끝납니다.', '참가비가 없습니다.'], 3),
  ],
}

/** The authoring read of one system exam: the empty one has no group, the reading one its reading group, any other the listening exam's groups. */
function authoringOf(id) {
  const base = asSystemExam(teachExamAnswer('fc_exams_get_authoring'), id)
  if (id === EMPTY_EXAM_ID) return { ...base, groups: [] }
  if (id === READING_EXAM_ID) return { ...base, exam: { ...base.exam, audio_mode: null }, frame: READING_FRAME, groups: [READING_GROUP] }
  return withTemplates(base)
}

/** The server's check of an exam with no group or with the reading group: its questions against the frame (the listening exam keeps the teacher fixture's). */
function checkOf(groups, frame) {
  const questions = groups.flatMap((group) => group.questions.map((question) => ({ group, question })))
  const score = questions.reduce((sum, { question }) => sum + question.points, 0)
  return {
    ready: false,
    issues: [
      { code: 'count_mismatch', skill: frame.skill, expected: frame.question_count, actual: questions.length },
      { code: 'score_mismatch', skill: frame.skill, expected: frame.max_score, actual: score },
      ...questions.filter(({ question }) => question.correct === null).map(({ group, question }) => ({ code: 'answer_missing', position: group.position, number: question.number })),
    ],
    sections: [{ skill: frame.skill, position: 1, question_count: frame.question_count, max_score: frame.max_score, duration_seconds: frame.duration_seconds, actual_count: questions.length, actual_score: score }],
    items: groups.map((group) => ({ position: group.position, group_id: group.id, skill: frame.skill, kind: 'passage', excerpt: (group.body ?? '').slice(0, 40), media_id: group.media?.id ?? null, question_count: group.questions.length, score: group.questions.reduce((sum, question) => sum + question.points, 0), retired: 0 })),
    total_seconds: frame.duration_seconds,
  }
}

/** The detail read (fc_exams_get_exam) of one system exam: no version yet for the empty and the reading draft. */
function examDetailOf(id) {
  const base = asSystemExam(teachExamAnswer('fc_exams_get_exam'), id)
  if (id !== EMPTY_EXAM_ID && id !== READING_EXAM_ID) return { ...base, versions: EXAM_VERSIONS }
  const authoring = authoringOf(id)
  return { ...base, blueprint: { ...base.blueprint, id: `b-${authoring.exam.code}` }, check: checkOf(authoring.groups, authoring.frame), versions: [] }
}

const EXAM_VERSIONS = REPORT.map((one) => ({ id: one.version_id, version: one.version, total_questions: 30, total_score: 100, total_seconds: 2400, published_at: '2026-11-20T02:00:00Z', unpublished_at: one.unpublished_at }))

// The shared catalogues of SCR-A-CATALOGUE (P3a): the production seed rows with their usage, a right-to-left language, a stopped language with a
// long name added later (id from 1000), a stopped part of speech; Arabic has a gender in use, so its genders dialog shows one locked box.
const lang = (id, code, name, nativeName, extra = {}) => ({ id, code, name, native_name: nativeName, iso639_1: code.slice(0, 2), iso639_3: null, locale: null, text_direction: 'ltr', kind: 'language', sort_group: 1, importance: 90, is_active: true, gender_ids: [], gender_usage: {}, usage: 0, ...extra })
const entry = (id, code, abbreviation, labelVi, labelEn, usage, isActive = true) => ({ id, code, abbreviation, label_vi: labelVi, label_en: labelEn, is_active: isActive, usage })
const CATALOGUE = {
  languages: [
    lang(1, 'en', 'English', 'English', { iso639_3: 'eng', locale: 'en-US', importance: 100, usage: 1840 }),
    lang(2, 'vi', 'Vietnamese', 'Tiếng Việt', { iso639_3: 'vie', locale: 'vi-VN', importance: 100, usage: 2210 }),
    lang(3, 'ja', 'Japanese', '日本語', { iso639_3: 'jpn', locale: 'ja-JP', usage: 312 }),
    lang(4, 'ar', 'Arabic', 'العربية', { iso639_3: 'ara', locale: 'ar', text_direction: 'rtl', importance: 80, gender_ids: [1, 2], gender_usage: { 2: 14 }, usage: 27 }),
    lang(5, 'ko', 'Korean', '한국어', { iso639_3: 'kor', locale: 'ko-KR', usage: 960 }),
    lang(1000, 'zh-hant', 'Chinese (Traditional, Taiwan and Hong Kong)', '繁體中文（台灣與香港）', { iso639_1: 'zh', iso639_3: 'zho', locale: 'zh-Hant-TW', importance: 40, is_active: false }),
  ],
  parts_of_speech: [
    entry(1, 'verb', 'v.', 'Động từ', 'Verb', 6120), entry(2, 'noun', 'n.', 'Danh từ', 'Noun', 15840), entry(3, 'adjective', 'adj.', 'Tính từ', 'Adjective', 4210),
    entry(4, 'adverb', 'adv.', 'Trạng từ', 'Adverb', 980), entry(5, 'pronoun', 'pron.', 'Đại từ', 'Pronoun', 140), entry(6, 'preposition', 'prep.', 'Giới từ', 'Preposition', 210),
    entry(7, 'conjunction', 'conj.', 'Liên từ', 'Conjunction', 95), entry(8, 'interjection', 'interj.', 'Thán từ', 'Interjection', 31), entry(9, 'article', 'art.', 'Mạo từ', 'Article', 12),
    entry(10, 'prefix', 'pref.', 'Tiền tố', 'Prefix', 8), entry(11, 'suffix', 'suff.', 'Hậu tố', 'Suffix', 6), entry(1000, 'particle', 'part.', 'Trợ từ (dùng cho tiếng Hàn và tiếng Nhật)', 'Particle (Korean and Japanese)', 0, false),
  ],
  genders: [
    entry(1, 'masculine', 'm', 'Giống đực', 'Masculine', 9), entry(2, 'feminine', 'f', 'Giống cái', 'Feminine', 14), entry(3, 'neuter', 'n', 'Giống trung', 'Neuter', 0),
    entry(4, 'plural', 'pl', 'Số nhiều', 'Plural', 0), entry(5, 'common', 'c', 'Giống chung', 'Common', 0), entry(6, 'masculine_plural', 'm.pl', 'Giống đực số nhiều', 'Masculine plural', 0),
    entry(7, 'feminine_plural', 'f.pl', 'Giống cái số nhiều', 'Feminine plural', 0), entry(8, 'neuter_plural', 'n.pl', 'Giống trung số nhiều', 'Neuter plural', 0), entry(9, 'common_plural', 'c.pl', 'Giống chung số nhiều', 'Common plural', 0),
  ],
  // P3b: the five games of the production seed (read only), and the ten production media rules plus one added later that no file uses yet.
  study_games: [
    { id: 1, code: 'review', sort_order: 1, usage: 48210 }, { id: 2, code: 'match', sort_order: 2, usage: 39120 }, { id: 3, code: 'guess', sort_order: 3, usage: 36400 },
    { id: 4, code: 'recall', sort_order: 4, usage: 33980 }, { id: 5, code: 'fill', sort_order: 5, usage: 30150 },
  ],
  media_rules: [
    { mime_type: 'application/pdf', kind: 'document', extension: 'pdf', max_bytes: 10485760, sniff_format: 'pdf', usage: 4 },
    { mime_type: 'audio/mp4', kind: 'audio', extension: 'm4a', max_bytes: 20971520, sniff_format: 'mp4', usage: 0 },
    { mime_type: 'audio/mpeg', kind: 'audio', extension: 'mp3', max_bytes: 104857600, sniff_format: 'mp3', usage: 312 },
    { mime_type: 'audio/ogg', kind: 'audio', extension: 'ogg', max_bytes: 20971520, sniff_format: 'ogg', usage: 0 },
    { mime_type: 'audio/wav', kind: 'audio', extension: 'wav', max_bytes: 20971520, sniff_format: 'wav', usage: 2 },
    { mime_type: 'audio/x-m4a', kind: 'audio', extension: 'm4a', max_bytes: 20971520, sniff_format: 'mp4', usage: 0 },
    { mime_type: 'image/jpeg', kind: 'image', extension: 'jpg', max_bytes: 5242880, sniff_format: 'jpeg', usage: 86 },
    { mime_type: 'image/png', kind: 'image', extension: 'png', max_bytes: 5242880, sniff_format: 'png', usage: 140 },
    { mime_type: 'image/webp', kind: 'image', extension: 'webp', max_bytes: 5242880, sniff_format: 'webp', usage: 51 },
    { mime_type: 'video/mp4', kind: 'video', extension: 'mp4', max_bytes: 104857600, sniff_format: 'mp4', usage: 3 },
    { mime_type: 'video/webm', kind: 'video', extension: 'webm', max_bytes: 104857600, sniff_format: 'webm', usage: 0 },
  ],
}
// Reads that answer one object: in the empty state they answer the object with empty lists.
const OWN_EMPTY = { fc_reference_list_catalogue: () => ({ languages: [], parts_of_speech: [], genders: [], study_games: [], media_rules: [] }) }

const ANSWERS = {
  ...CONTENT_ANSWERS,
  ...EBOOK_ANSWERS,
  ...STORY_ANSWERS,
  fc_exams_get_exam_report: (body) => (body.p_exam === ADMIN_EXAM_ID ? REPORT : []),
  fc_exams_list_template_frames: () => FRAMES,
  fc_exams_list_group_templates: () => TEMPLATE_GROUPS.map(({ id, label, first_question, question_count }) => ({ id, label, first_question, question_count })),
  fc_exams_list_group_templates_manage: () => TEMPLATE_GROUPS,
  fc_exams_list_exam_catalogue: () => EXAM_CATALOGUE,
  fc_exams_list_frames_manage: () => FRAMES_MANAGE,
  fc_exams_list_exams_page: (body) => examsPage(body),
  fc_exams_get_authoring: (body) => authoringOf(body.p_id ?? ADMIN_EXAM_ID),
  // The versions the report names (v-2 live, v-1 closed), so "report → review" picks the same version as real data does.
  fc_exams_get_exam: (body) => examDetailOf(body.p_id ?? ADMIN_EXAM_ID),
  fc_exams_preview_exam: () => teachExamAnswer('fc_exams_preview_exam'),
  fc_exams_get_exam_version: () => teachExamAnswer('fc_exams_get_exam_version'),
  // The trials of ADMIN_EXAM_ID (a submitted mock and a running practice); any other exam has none yet (the empty state of SCR-A-TRIALS).
  fc_exams_list_trials: (body) => (body.p_exam === undefined || body.p_exam === ADMIN_EXAM_ID ? teachExamAnswer('fc_exams_list_trials') : []),
  fc_exams_get_my_attempt: (body) => teachExamAnswer('fc_exams_get_my_attempt', body),
  fc_exams_get_my_result: (body) => teachExamAnswer('fc_exams_get_my_result', body),
  fc_support_list_conversations: (body) => CONVERSATIONS.filter((row) => body.p_status == null || row.status === body.p_status),
  fc_support_list_messages: () => [...SUPPORT_MESSAGES].reverse(),
  fc_support_mark_read: () => null,
  fc_wallet_list_coin_plans_admin: () => COIN_PLANS,
  fc_wallet_get_user_wallet: () => WALLET,
  fc_wallet_list_coin_transactions: () => COIN_LEDGER,
  fc_admin_list_settings: () => SETTINGS,
  fc_reference_list_catalogue: () => CATALOGUE,
  fc_admin_list_client_log_accounts: (body) => (body.p_owner === undefined ? LOG_ACCOUNTS : LOG_ACCOUNTS.filter((row) => row.owner_id === body.p_owner)).slice(body.p_offset ?? 0, (body.p_offset ?? 0) + (body.p_limit ?? 20)).map((row) => ({ ...row, total: LOG_ACCOUNTS.length })),
  fc_admin_get_client_logs_histogram: (body) => logHistogramOf(body),
  fc_admin_list_client_log_issues: () => LOG_ISSUES,
  fc_admin_set_client_log_issue_status: () => null,
  fc_admin_list_client_logs: (body) => LOG_LINES.filter((row) => body.p_app_version == null || row.app_version === body.p_app_version).map((row, _index, all) => ({ ...row, total: all.length })),
  fc_admin_list_audit_logs: (body) => AUDIT.slice(body.p_offset ?? 0, (body.p_offset ?? 0) + (body.p_limit ?? 20)).map((row) => ({ ...row, total: AUDIT.length })),
  fc_accounts_list_roles: () => ROLES,
  fc_accounts_list_role_permissions: () => ({
    permissions: [...SUPER_ADMIN_PERMISSIONS, 'teach.personal'].sort().map((code) => ({ code, module: code.split('.')[0], super_only: SUPER_ONLY.has(code) })),
    roles: ROLES.map((role) => ({ code: role.code, permissions: [...(ROLE_PERMISSIONS[role.code] ?? [])].sort() })),
  }),
  fc_accounts_list_role_holders: (body) => holdersOf(body.p_role ?? 'admin').slice(body.p_offset ?? 0, (body.p_offset ?? 0) + (body.p_limit ?? 20)),
  fc_admin_get_dashboard_stats: () => DASHBOARD,
  // The viewer is the super admin, so the super-admin-only controls are drawn and measured (coin adjust, Premium grant and revoke, COIN-60).
  fc_accounts_check_super_admin: () => true,
  fc_accounts_list_users: (body) => USERS.slice(body.p_offset ?? 0, (body.p_offset ?? 0) + (body.p_limit ?? 20)).map((row) => ({ ...row, total: 132 })),
  fc_organizations_list_organizations: (body) => ORGS.slice(body.p_offset ?? 0, (body.p_offset ?? 0) + (body.p_limit ?? 20)).map((row) => ({ ...row, total: ORGS.length })),
  fc_organizations_get_org: (body) => {
    const org = ORGS.find((row) => row.id === body.p_org) ?? ORGS[0]
    return { organization: { id: org.id, name: org.name, status: org.status, created_at: org.created_at }, ...ORG_DETAIL }
  },
  fc_accounts_get_user: (body) => {
    const user = USERS.find((row) => row.id === body.p_user) ?? USERS[0]
    return [{ ...user, ...USER_DETAIL, ...(user.status === 'deactivated' ? { deactivated_at: '2026-12-05T02:00:00Z', deactivation_reason: 'Gửi tin rác trong lớp' } : {}) }]
  },
}

// The reads that are lists: in the empty state (`verify:screen --rpc admin` checks data and empty) they answer no rows, so every admin list shows its
// empty state; a page of one record (an account, an organisation, the settings, the dashboard) keeps its data.
const LISTS = new Set([
  ...CONTENT_LISTS,
  'fc_support_list_conversations',
  'fc_admin_list_client_log_accounts',
  'fc_admin_list_client_logs',
  'fc_admin_list_client_log_issues',
  'fc_admin_get_client_logs_histogram',
  'fc_admin_list_audit_logs',
  'fc_accounts_list_role_holders',
  'fc_accounts_list_users',
  'fc_wallet_list_coin_transactions',
  'fc_organizations_list_organizations',
  // SCR-A-GROUP-TEMPLATES, state empty: the frame has no template group (24.2q).
  'fc_exams_list_group_templates_manage',
  'fc_exams_list_frames_manage',
])

// SCR-A-EXAM-FORMATS, state empty: no exam type yet.
const EXAM_EMPTY = { fc_exams_list_exam_catalogue: () => ({ types: [], formats: [] }) }

/** The fake answer of one RPC, or undefined for a name the fixture does not know (the run then cuts it like any other backend call). */
export function adminAnswer(name, body = {}, state = '') {
  const answer = ANSWERS[name]
  if (answer === undefined) return undefined
  const empty = CONTENT_EMPTY[name] ?? EBOOK_EMPTY[name] ?? STORY_EMPTY[name] ?? EXAM_EMPTY[name] ?? OWN_EMPTY[name]
  if (state === 'empty' && empty !== undefined) return empty(body)
  return state === 'empty' && LISTS.has(name) ? [] : answer(body)
}

export const ADMIN_RPCS = Object.keys(ANSWERS)
