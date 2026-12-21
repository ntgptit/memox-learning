// Fake answers of the server RPCs behind the support chat (S43 "Vẫn cần giúp?", S44), for `verify:screen --rpc support`: the backend is cut there, and
// whether the chat is switched on is a public setting read from the server (features/support/hooks/use-support-enabled.ts). Data only.

/** The answer for one RPC name, or undefined when the fixture does not know it (the request is then cut like the rest of the backend). */
export function supportAnswer(name) {
  if (name === 'fc_admin_get_public_settings') return { 'support.enabled': true }
  return undefined
}
