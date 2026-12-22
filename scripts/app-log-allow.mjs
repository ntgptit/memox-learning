// App warnings a verify-screen run may see without failing (scripts/verify-screen-app-logs.mjs). Each entry needs a reason; add one only when the
// warning is expected in the measured setup, never to hide a bug (log a defect for that). signedInOnly: only in a fake signed-in session.
export const APP_LOG_ALLOW = [
  {
    pattern: /Failed to fetch/,
    reason: 'the fake signed-in session has no backend (browser-check.mjs cutBackend): every request no fixture answers fails to fetch',
    signedInOnly: true,
  },
  {
    pattern: /FunctionsFetchError: Failed to send a request to the Edge Function/,
    reason: 'the fake signed-in session cuts Edge Function requests (browser-check.mjs cutBackend), which @supabase/functions-js wraps as FunctionsFetchError',
    signedInOnly: true,
  },
  {
    pattern: /^\[server-read\] reading the learner (classes|assignments) failed ClassError: class rpc failed: unknown/,
    reason: 'the learner class RPCs have no fixture in a fake session, and the cut request reaches the class reader as an error without a code',
    signedInOnly: true,
  },
  {
    pattern: /^\[server-read\] reading (the display name|the class|the class members|the class assignments|the assignment results|my exams) failed ClassError: class rpc failed: unknown/,
    reason: 'error recipes for /join/$token, /teach/classes/* and /teach/exams intentionally run without their RPC fixture, so browser-check.mjs cutBackend fails the class RPC without a code',
    signedInOnly: true,
  },
  {
    pattern: /^\[admin-media-urls\] reading the address of a file failed MediaRequestError: The media service could not be reached\.$/,
    reason: 'the fake signed-in session cuts Edge Function requests (browser-check.mjs cutBackend), so admin media URL resolution throws MediaRequestError("unreachable") on seeded image blocks',
    signedInOnly: true,
  },
  {
    pattern: /^\[teaching-access\] reading the capabilities failed ClassError: class rpc failed: unknown/,
    reason: 'the teaching capabilities RPC has no fixture in a fake session; the cut request fails without a code and the hook falls back to no teaching access',
    signedInOnly: true,
  },
  {
    pattern: /^\[sync-watchdog\] sync (keeps failing; reconnecting|still failing after a reconnect; suggesting a reload)/,
    reason: 'the fake signed-in session cuts PowerSync HTTP and WebSocket sync (browser-check.mjs cutBackend), so a long multi-route context hits the watchdog timer',
    signedInOnly: true,
  },
  {
    pattern: /^\[(exam-read|exam-attempt)\] (reading|loading) the .+ failed ExamRuleError: unknown attempt/,
    reason: 'verify-screen opens parameterized attempt routes before seeding (and in the unseeded empty-account state), where the sample attempt row is absent',
    signedInOnly: true,
  },
]
