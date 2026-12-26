// Edge Function "class-invite": invites a person to a class by e-mail (docs/product/features/edu-platform.md E14, E20, E37, section 5.4).
// It holds the Supabase service-role key because it must know whether an address already has an account and call Auth's inviteUserByEmail.
// The teacher's JWT is verified with the auth server; whether they teach the class, and the limits, are the database's answer
// (supabase/migrations/20261125020000_create_class_email_invites.sql). The logic is in core/ (plain TypeScript, tested with Node);
// this file only wires it to Deno and supabase-js.
//
// Secrets (supabase secrets set ...): CLASS_INVITE_ALLOWED_ORIGINS, INVITE_REDIRECT_URL (also used by admin-users). SUPABASE_URL and
// SUPABASE_SERVICE_ROLE_KEY are provided by the platform. The mail itself needs a real SMTP in the Auth settings before this is used
// for real (the default Supabase mailer sends very few mails an hour): the owner's step, see docs/runbooks/class-invite.md.
import { createClient } from '@supabase/supabase-js'

import { ConfigError, readConfig } from './core/config.ts'
import { createHandler, type UserVerifier } from './core/handler.ts'
import { createClassInviteService, type ClassInviteDatabase, type Logger, type MailOutcome, type Mailer } from './core/service.ts'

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
  const rpc = async (name: string, args: Record<string, unknown>): Promise<unknown> => {
    const { data, error } = await supabase.rpc(name, args)
    // The error object carries the SQLSTATE in `code`, which the service maps.
    if (error !== null) throw error
    return data
  }
  const db: ClassInviteDatabase = {
    findInvitee: async (email) => ((await rpc('fc_classes_find_invitee_by_email', { p_email: email })) as string | null) ?? null,
    takeQuota: async (actor, classId, email, invitee) => {
      await rpc('fc_classes_take_invite_quota', { p_actor: actor, p_class: classId, p_email: email, p_invitee: invitee })
    },
    releaseQuota: async (actor) => {
      await rpc('fc_classes_release_invite_quota', { p_actor: actor })
    },
    createInvite: async (actor, classId, email, invitee) =>
      ((await rpc('fc_classes_create_email_invite', { p_actor: actor, p_class: classId, p_email: email, p_invitee: invitee })) as string | null) ?? null,
    getInviteContext: async (actor, classId) => {
      const [classRow, profileRow] = await Promise.all([
        supabase.from('classes').select('name').eq('id', classId).maybeSingle(),
        supabase.from('user_profiles').select('display_name').eq('user_id', actor).maybeSingle(),
      ])
      const className = typeof classRow.data?.name === 'string' ? classRow.data.name : undefined
      const teacherName = typeof profileRow.data?.display_name === 'string' ? profileRow.data.display_name : undefined
      return { className, teacherName }
    },
  }
  const mailer: Mailer = {
    async invite(email, redirectTo, data): Promise<MailOutcome> {
      const { data: result, error } = await supabase.auth.admin.inviteUserByEmail(email, { redirectTo, ...(data === undefined ? {} : { data }) })
      if (error === null && result.user !== null) return { status: 'sent' }
      if (error !== null && (error.status === 422 || /already.*(registered|exists)/i.test(error.message))) return { status: 'exists' }
      if (error !== null && error.status === 400) return { status: 'rejected' }
      throw error ?? new Error('the invitation returned no user')
    },
  }
  return createHandler({ config, verifier, service: createClassInviteService({ db, mailer, config, logger }), logger })
}

let handler: ((request: Request) => Promise<Response>) | null = null

Deno.serve(async (request) => {
  try {
    handler ??= build()
  } catch (error) {
    // A missing secret is an operator problem: say which setting in the log, nothing to the caller.
    logger.error('class_invite.not_configured', { problems: error instanceof ConfigError ? error.problems : ['unexpected startup error'] })
    return new Response(JSON.stringify({ error: { code: 'internal', message: 'The class-invite service is not configured.' } }), { status: 503, headers: { 'Content-Type': 'application/json' } })
  }
  return handler(request)
})
