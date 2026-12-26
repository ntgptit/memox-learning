import { describe, expect, it, vi } from 'vitest'

import { ConfigError, readConfig } from './config.ts'
import { createHandler } from './handler.ts'
import { createClassInviteService, normaliseClassId, normaliseEmail, type ClassInviteDatabase, type MailOutcome, type Mailer } from './service.ts'

const ORIGIN = 'https://app.example.test'
const REDIRECT = 'https://app.example.test/auth/callback'
const CLASS_ID = '11111111-1111-4111-8111-111111111111'
const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }

interface Setup {
  /** The account that owns the address, as the first lookup answers; `later` is the answer to a second lookup. */
  account?: string | null
  later?: string | null
  take?: ClassInviteDatabase['takeQuota']
  create?: ClassInviteDatabase['createInvite']
  context?: ClassInviteDatabase['getInviteContext']
  mail?: MailOutcome | Error
}

function setup(options: Setup = {}) {
  const lookups: Array<string | null> = [options.account ?? null, options.later ?? null]
  const calls: string[] = []
  const db: ClassInviteDatabase = {
    findInvitee: vi.fn(() => Promise.resolve(lookups.shift() ?? null)),
    takeQuota: vi.fn((actor: string, classId: string, email: string, invitee: string | null) => {
      calls.push('take')
      return (options.take ?? (() => Promise.resolve()))(actor, classId, email, invitee)
    }),
    releaseQuota: vi.fn(() => {
      calls.push('release')
      return Promise.resolve()
    }),
    createInvite: vi.fn((actor: string, classId: string, email: string, invitee: string | null) => {
      calls.push('create')
      return (options.create ?? (() => Promise.resolve('invite-1')))(actor, classId, email, invitee)
    }),
    getInviteContext: vi.fn((actor: string, classId: string) => (options.context ?? (() => Promise.resolve({ className: 'Sơ cấp 2A', teacherName: 'Cô Lan' })))(actor, classId)),
  }
  const invite = vi.fn(() => {
    calls.push('mail')
    return options.mail instanceof Error ? Promise.reject(options.mail) : Promise.resolve(options.mail ?? ({ status: 'sent' } as MailOutcome))
  })
  const mailer: Mailer = { invite }
  const service = createClassInviteService({ db, mailer, config: { inviteRedirectUrl: REDIRECT }, logger })
  const verifier = { verify: vi.fn((token: string) => Promise.resolve(token === 'good' ? { id: 'teacher-1' } : null)) }
  const handler = createHandler({ config: { allowedOrigins: [ORIGIN] }, verifier, service, logger })
  const post = (body: unknown, token: string | null = 'good', origin = ORIGIN) =>
    handler(
      new Request('https://x.test/class-invite', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin, ...(token === null ? {} : { authorization: `Bearer ${token}` }) },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      }),
    )
  return { db, invite, calls, post, handler, verifier }
}

const ask = (email = 'Student@Example.com') => ({ action: 'invite', classId: CLASS_ID, email })
const errorOf = async (response: Response) => ((await response.json()) as { error: { code: string } }).error.code

describe('normalisers', () => {
  it('trims and lower-cases a plausible address and refuses the rest', () => {
    expect(normaliseEmail('  New@Example.COM ')).toBe('new@example.com')
    for (const bad of ['', 'no-at', 'a@b', 'a b@c.d', 'a@@c.d', 42, null, 'x'.repeat(250) + '@e.com']) expect(() => normaliseEmail(bad)).toThrow()
  })

  it('wants a class id that is a UUID', () => {
    expect(normaliseClassId(CLASS_ID.toUpperCase())).toBe(CLASS_ID)
    for (const bad of ['', 'abc', 42, null, `${CLASS_ID}0`]) expect(() => normaliseClassId(bad)).toThrow()
  })
})

describe('AC-14: an address with an account and one without get the same answer', () => {
  it('sends no mail to an account: the invite waits in the app', async () => {
    const w = setup({ account: 'account-1' })
    const response = await w.post(ask())
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'sent' })
    expect(w.invite).not.toHaveBeenCalled()
    expect(w.db.takeQuota).toHaveBeenCalledWith('teacher-1', CLASS_ID, 'student@example.com', 'account-1')
    expect(w.db.createInvite).toHaveBeenCalledWith('teacher-1', CLASS_ID, 'student@example.com', 'account-1')
  })

  it('mails an address without an account through Auth with class metadata and keeps the invite for the account to come', async () => {
    const w = setup({ account: null })
    const response = await w.post(ask())
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'sent' })
    expect(w.invite).toHaveBeenCalledWith('student@example.com', REDIRECT, {
      invite_kind: 'class',
      class_name: 'Sơ cấp 2A',
      teacher_name: 'Cô Lan',
    })
    expect(w.db.createInvite).toHaveBeenCalledWith('teacher-1', CLASS_ID, 'student@example.com', null)
  })

  it('still sends the invitation when reading the class context fails', async () => {
    const w = setup({ account: null, context: () => Promise.reject(new Error('lookup failed')) })
    const response = await w.post(ask())
    expect(response.status).toBe(200)
    expect(w.invite).toHaveBeenCalledWith('student@example.com', REDIRECT, { invite_kind: 'class' })
  })
})

describe('AC-26 and the order of the steps', () => {
  it('takes a place before anything is sent, and sends nothing when the database refuses', async () => {
    const w = setup({ take: () => Promise.reject({ code: '53400', message: 'limit' }) })
    const response = await w.post(ask())
    expect(response.status).toBe(429)
    expect(await errorOf(response)).toBe('too_many')
    expect(w.invite).not.toHaveBeenCalled()
    expect(w.db.createInvite).not.toHaveBeenCalled()
    expect(w.db.releaseQuota).not.toHaveBeenCalled()
  })

  it('refuses a caller who does not teach the class (403) and a class that cannot take invitations (409) before any mail', async () => {
    for (const [code, status] of [['42501', 403], ['23514', 409]] as const) {
      const w = setup({ take: () => Promise.reject({ code, message: 'x' }) })
      expect((await w.post(ask())).status).toBe(status)
      expect(w.invite).not.toHaveBeenCalled()
    }
  })

  it('takes the place, then sends, then records', async () => {
    const w = setup()
    await w.post(ask())
    expect(w.calls).toEqual(['take', 'mail', 'create'])
  })

  it('gives the place back when the mail service fails (502), refuses the address (400) or the Auth API is down', async () => {
    const down = setup({ mail: new Error('smtp down') })
    expect((await down.post(ask())).status).toBe(502)
    expect(down.calls).toEqual(['take', 'mail', 'release'])
    expect(down.db.createInvite).not.toHaveBeenCalled()

    const rejected = setup({ mail: { status: 'rejected' } })
    const response = await rejected.post(ask())
    expect(response.status).toBe(400)
    expect(rejected.calls).toEqual(['take', 'mail', 'release'])
  })

  it('treats an address that got an account in the meantime as an account: no new mail, the place stays used', async () => {
    const w = setup({ account: null, later: 'account-2', mail: { status: 'exists' } })
    const response = await w.post(ask())
    expect(response.status).toBe(200)
    expect(w.calls).toEqual(['take', 'mail', 'create'])
    expect(w.db.createInvite).toHaveBeenCalledWith('teacher-1', CLASS_ID, 'student@example.com', 'account-2')
  })

  it('gives the place back when it cannot tell who owns an address Auth says is taken', async () => {
    const w = setup({ account: null, later: null, mail: { status: 'exists' } })
    expect((await w.post(ask())).status).toBe(502)
    expect(w.calls).toEqual(['take', 'mail', 'release'])
  })

  it('gives the place back when the record of an invite to an account fails, but keeps it once a mail went out', async () => {
    const account = setup({ account: 'account-1', create: () => Promise.reject(new Error('db down')) })
    expect((await account.post(ask())).status).toBe(500)
    expect(account.calls).toEqual(['take', 'create', 'release'])

    const mailed = setup({ account: null, create: () => Promise.reject(new Error('db down')) })
    expect((await mailed.post(ask())).status).toBe(500)
    expect(mailed.calls).toEqual(['take', 'mail', 'create'])
  })

  it('does not hide the first failure when giving the place back fails too', async () => {
    const w = setup({ mail: new Error('smtp down') })
    ;(w.db.releaseQuota as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('db down'))
    expect((await w.post(ask())).status).toBe(502)
  })
})

describe('the handler', () => {
  it('needs a bearer token the auth server accepts', async () => {
    const w = setup()
    expect((await w.post(ask(), null)).status).toBe(401)
    expect((await w.post(ask(), 'bad')).status).toBe(401)
    expect(w.db.takeQuota).not.toHaveBeenCalled()
  })

  it('takes the teacher from the token, never from the body', async () => {
    const w = setup()
    await w.post({ ...ask(), actor: 'someone-else', teacher: 'someone-else' })
    expect(w.db.takeQuota).toHaveBeenCalledWith('teacher-1', CLASS_ID, 'student@example.com', null)
  })

  it('refuses a body that is not JSON, not an object, too large, with an unknown action, a bad class id or a bad address', async () => {
    const w = setup()
    expect((await w.post('not json')).status).toBe(400)
    expect((await w.post('[]')).status).toBe(400)
    expect((await w.post('x'.repeat(5000))).status).toBe(413)
    expect((await w.post({ action: 'delete' })).status).toBe(400)
    expect((await w.post({ ...ask(), classId: 'nope' })).status).toBe(400)
    expect((await w.post({ ...ask(), email: 'nope' })).status).toBe(400)
    expect(w.db.takeQuota).not.toHaveBeenCalled()
  })

  it('answers only POST, and CORS only to an allowed origin', async () => {
    const w = setup()
    expect((await w.handler(new Request('https://x.test/class-invite', { method: 'GET' }))).status).toBe(405)
    const allowed = await w.handler(new Request('https://x.test/class-invite', { method: 'OPTIONS', headers: { origin: ORIGIN } }))
    expect(allowed.status).toBe(204)
    expect(allowed.headers.get('access-control-allow-origin')).toBe(ORIGIN)
    const other = await w.handler(new Request('https://x.test/class-invite', { method: 'OPTIONS', headers: { origin: 'https://evil.test' } }))
    expect(other.headers.get('access-control-allow-origin')).toBeNull()
  })
})

describe('readConfig', () => {
  const env = (values: Record<string, string>) => (name: string) => values[name]

  it('reads the origins and the redirect', () => {
    expect(readConfig(env({ CLASS_INVITE_ALLOWED_ORIGINS: `${ORIGIN}/, https://b.test`, INVITE_REDIRECT_URL: REDIRECT }))).toEqual({
      allowedOrigins: [ORIGIN, 'https://b.test'],
      inviteRedirectUrl: REDIRECT,
    })
  })

  it('reports every problem at once, never a value', () => {
    expect(() => readConfig(env({}))).toThrow(ConfigError)
    try {
      readConfig(env({ CLASS_INVITE_ALLOWED_ORIGINS: '*', INVITE_REDIRECT_URL: 'http://insecure.test' }))
      expect.unreachable()
    } catch (error) {
      expect((error as ConfigError).problems).toEqual(['CLASS_INVITE_ALLOWED_ORIGINS must list origins, not *', 'INVITE_REDIRECT_URL must be an https URL'])
    }
  })
})
