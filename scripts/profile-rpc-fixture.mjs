// Fake answers of the server RPCs behind Settings → Tài khoản (useMyProfile, useMyAvatar), for `verify:screen --rpc profile` (24.2q): the backend is cut
// there and the profile is not synced to the device, so without these the row "Sửa hồ sơ" stays disabled and its dialog cannot be opened (--click).
// Data only, in the shape features/settings/data/profile-rpc.ts and avatar-rpc.ts parse. No picture: a picture is read through the media function.

const PROFILE = { display_name: 'Nguyễn Thị Lan', native_language_id: null, learning_goal: 'exam' }

/** The answer for one RPC name, or undefined when the fixture does not know it. The empty state is a learner who never saved a profile (null). */
export function profileAnswer(name, _body = {}, state = '') {
  if (name === 'fc_accounts_get_my_profile') return state === 'empty' ? null : PROFILE
  if (name === 'fc_accounts_get_my_avatar') return null
  return undefined
}
