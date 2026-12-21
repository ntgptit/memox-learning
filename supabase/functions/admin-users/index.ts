// Edge Function "admin-users": the only place besides `media` that holds the Supabase service-role key. Today it invites a new
// account by e-mail (the Auth admin API needs the service role). The caller's JWT is verified with the auth server; whether they
// are an admin is the database's answer (supabase/migrations/20261118231330_admin_invite.sql). The logic is in core/ (plain
// TypeScript, tested with Node); this file only wires it to Deno and supabase-js.
//
// Secrets (supabase secrets set ...): ADMIN_USERS_ALLOWED_ORIGINS, INVITE_REDIRECT_URL. SUPABASE_URL and
// SUPABASE_SERVICE_ROLE_KEY are provided by the platform. See docs/runbooks/admin-site.md.
import { createClient } from '@supabase/supabase-js'

import { ConfigError, readConfig } from './core/config.ts'
import { createHandler, type UserVerifier } from './core/handler.ts'
import { createAdminUsersService, type AdminUsersDatabase, type InviteOutcome, type Inviter, type Logger } from './core/service.ts'

declare const Deno: {
  env: { get(name: string): string | undefined }
  serve(handler: (request: Request) => Response | Promise<Response>): unknown
}

const logger: Logger = {
  info: (event, fields) => console.log(JSON.stringify({ level: 'info', event, ...fields })),
  warn: (event, fields) => console.warn(JSON.stringify({ level: 'warn', event, ...fields })),
  error: (event, fields) => console.error(JSON.stringify({ level: 'error', event, ...fields })),
}

function build(): (request: Request) => Promise<Response> {
  const config = readConfig((name) => Deno.env.get(name))
  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (url === undefined || serviceKey === undefined) throw new ConfigError(['SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing'])

  // The service-role client never leaves this function.
  const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const verifier: UserVerifier = {
    async verify(token) {
      const { data, error } = await supabase.auth.getUser(token)
      if (error !== null || data.user === null) return null
      return { id: data.user.id }
    },
  }
  const rpc = async (name: string, args: Record<string, unknown>): Promise<void> => {
    const { error } = await supabase.rpc(name, args)
    // The error object carries the SQLSTATE in `code`, which the service maps.
    if (error !== null) throw error
  }
  const db: AdminUsersDatabase = {
    inviteCheck: (actor) => rpc('fc_accounts_check_admin_invite', { p_actor: actor }),
    inviteRecord: (actor, userId, email) => rpc('fc_accounts_record_admin_invite', { p_actor: actor, p_user: userId, p_email: email }),
  }
  const inviter: Inviter = {
    async invite(email, redirectTo): Promise<InviteOutcome> {
      const { data, error } = await supabase.auth.admin.inviteUserByEmail(email, { redirectTo })
      if (error === null && data.user !== null) return { status: 'invited', userId: data.user.id }
      if (error !== null && (error.status === 422 || /already.*(registered|exists)/i.test(error.message))) return { status: 'exists' }
      if (error !== null && error.status === 400) return { status: 'rejected' }
      throw error ?? new Error('the invitation returned no user')
    },
  }
  return createHandler({ config, verifier, service: createAdminUsersService({ db, inviter, config, logger }), logger })
}

let handler: ((request: Request) => Promise<Response>) | null = null

Deno.serve(async (request) => {
  try {
    handler ??= build()
  } catch (error) {
    // A missing secret is an operator problem: say which setting in the log, nothing to the caller.
    logger.error('admin_users.not_configured', { problems: error instanceof ConfigError ? error.problems : ['unexpected startup error'] })
    return new Response(JSON.stringify({ error: { code: 'internal', message: 'The admin-users service is not configured.' } }), { status: 503, headers: { 'Content-Type': 'application/json' } })
  }
  return handler(request)
})
