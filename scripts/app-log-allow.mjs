// App warnings a verify-screen run may see without failing (scripts/verify-screen-app-logs.mjs). Each entry needs a reason; add one only when the
// warning is expected in the measured setup, never to hide a bug (log a defect for that). signedInOnly: only in a fake signed-in session.
export const APP_LOG_ALLOW = [
  {
    pattern: /Failed to fetch/,
    reason: 'the fake signed-in session has no backend (browser-check.mjs cutBackend): every request no fixture answers fails to fetch',
    signedInOnly: true,
  },
  {
    pattern: /^\[server-read\] reading the learner (classes|assignments) failed ClassError: class rpc failed: unknown/,
    reason: 'the learner class RPCs have no fixture in a fake session, and the cut request reaches the class reader as an error without a code',
    signedInOnly: true,
  },
  {
    pattern: /^\[teaching-access\] reading the capabilities failed ClassError: class rpc failed: unknown/,
    reason: 'the teaching capabilities RPC has no fixture in a fake session; the cut request fails without a code and the hook falls back to no teaching access',
    signedInOnly: true,
  },
]
