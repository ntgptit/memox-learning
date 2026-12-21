import { describe, expect, it, vi } from 'vitest'

import { ConfigError, readConfig } from './config.ts'
import { createHandler } from './handler.ts'
import { createAdminUsersService, normaliseEmail, type AdminUsersDatabase, type InviteOutcome, type Inviter } from './service.ts'

const ORIGIN = 'https://app.example.test'
const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }

function setup(overrides: { check?: AdminUsersDatabase['inviteCheck']; outcome?: InviteOutcome | Error; record?: AdminUsersDatabase['inviteRecord'] } = {}) {
  const db: AdminUsersDatabase = { inviteCheck: vi.fn(overrides.check ?? (() => Promise.resolve())), inviteRecord: vi.fn(overrides.record ?? (() => Promise.resolve())) }
  const invite = vi.fn(() => (overrides.outcome instanceof Error ? Promise.reject(overrides.outcome) : Promise.resolve(overrides.outcome ?? ({ status: 'invited', userId: 'new-user' } as InviteOutcome))))
  const inviter: Inviter = { invite }
  const service = createAdminUsersService({ db, inviter, config: { inviteRedirectUrl: 'https://app.example.test/auth/callback' }, logger })
  const verifier = { verify: vi.fn((token: string) => Promise.resolve(token === 'good' ? { id: 'admin-1' } : null)) }
  const handler = createHandler({ config: { allowedOrigins: [ORIGIN] }, verifier, service, logger })
  const post = (body: unknown, token: string | null = 'good', origin = ORIGIN) =>
    handler(new Request('https://x.test/admin-users', { method: 'POST', headers: { 'content-type': 'application/json', origin, ...(token === null ? {} : { authorization: `Bearer ${token}` }) }, body: JSON.stringify(body) }))
  return { db, invite, verifier, post, handler }
}

const errorOf = async (response: Response) => ((await response.json()) as { error: { code: string } }).error.code

describe('normaliseEmail', () => {
  it('trims and lower-cases a plausible address and refuses the rest', () => {
    expect(normaliseEmail('  New@Example.COM ')).toBe('new@example.com')
    for (const bad of ['', 'no-at', 'a@b', 'a b@c.d', 'a@@c.d', 42, null, 'x'.repeat(250) + '@e.com']) expect(() => normaliseEmail(bad)).toThrow()
  })
})

describe('invite', () => {
  it('checks the actor first, then invites, then records with the new id', async () => {
    const w = setup()
    const response = await w.post({ action: 'invite', email: 'New@Example.com' })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ userId: 'new-user' })
    expect(w.db.inviteCheck).toHaveBeenCalledWith('admin-1')
    expect(w.invite).toHaveBeenCalledWith('new@example.com', 'https://app.example.test/auth/callback')
    expect(w.db.inviteRecord).toHaveBeenCalledWith('admin-1', 'new-user', 'new@example.com')
  })

  it('never reaches the Auth API for a caller the database refuses', async () => {
    const w = setup({ check: () => Promise.reject({ code: '42501', message: 'admin role required' }) })
    const response = await w.post({ action: 'invite', email: 'a@b.co' })
    expect(response.status).toBe(403)
    expect(await errorOf(response)).toBe('forbidden')
    expect(w.invite).not.toHaveBeenCalled()
    expect(w.db.inviteRecord).not.toHaveBeenCalled()
  })

  it('answers 429 over the hourly ceiling', async () => {
    const w = setup({ check: () => Promise.reject({ code: '53400', message: 'x' }) })
    expect((await w.post({ action: 'invite', email: 'a@b.co' })).status).toBe(429)
  })

  it('says 409 for an e-mail that already has an account, 400 for one Auth refuses, 502 when Auth is down', async () => {
    expect((await setup({ outcome: { status: 'exists' } }).post({ action: 'invite', email: 'a@b.co' })).status).toBe(409)
    expect((await setup({ outcome: { status: 'rejected' } }).post({ action: 'invite', email: 'a@b.co' })).status).toBe(400)
    expect((await setup({ outcome: new Error('down') }).post({ action: 'invite', email: 'a@b.co' })).status).toBe(502)
  })

  it('still succeeds when only the audit write fails (the invitation is already out)', async () => {
    const w = setup({ record: () => Promise.reject(new Error('db')) })
    expect((await w.post({ action: 'invite', email: 'a@b.co' })).status).toBe(200)
    expect(logger.error).toHaveBeenCalledWith('admin_users.audit_failed', expect.anything())
  })
})

describe('requests', () => {
  it('refuses a missing or invalid token, a bad body, an unknown action and a GET', async () => {
    const w = setup()
    expect((await w.post({ action: 'invite', email: 'a@b.co' }, null)).status).toBe(401)
    expect((await w.post({ action: 'invite', email: 'a@b.co' }, 'bad')).status).toBe(401)
    expect(await errorOf(await w.post({ action: 'dance' }))).toBe('invalid_request')
    expect((await w.post({ action: 'invite' })).status).toBe(400)
    expect((await w.handler(new Request('https://x.test/', { method: 'GET' }))).status).toBe(405)
    expect(w.invite).not.toHaveBeenCalled()
  })

  it('takes the caller from the token, never from the body', async () => {
    const w = setup()
    await w.post({ action: 'invite', email: 'a@b.co', actor: 'someone-else', role: 'admin' })
    expect(w.db.inviteCheck).toHaveBeenCalledWith('admin-1')
  })

  it('allows the CORS headers only for a listed origin and answers the preflight', async () => {
    const w = setup()
    expect((await w.post({ action: 'invite', email: 'a@b.co' })).headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN)
    expect((await w.post({ action: 'invite', email: 'a@b.co' }, 'good', 'https://evil.test')).headers.get('Access-Control-Allow-Origin')).toBeNull()
    const preflight = await w.handler(new Request('https://x.test/', { method: 'OPTIONS', headers: { origin: ORIGIN } }))
    expect(preflight.status).toBe(204)
  })

  it('refuses a body that is too large', async () => {
    const response = await setup().post({ action: 'invite', email: 'a@b.co', pad: 'x'.repeat(5000) })
    expect(response.status).toBe(413)
  })
})

describe('readConfig', () => {
  it('reads origins and the redirect URL, and reports every problem at once', () => {
    expect(readConfig((name) => ({ ADMIN_USERS_ALLOWED_ORIGINS: 'https://a.test/, https://b.test', INVITE_REDIRECT_URL: 'https://a.test/auth/callback' })[name])).toEqual({ allowedOrigins: ['https://a.test', 'https://b.test'], inviteRedirectUrl: 'https://a.test/auth/callback' })
    expect(() => readConfig(() => undefined)).toThrow(ConfigError)
    try {
      readConfig((name) => ({ ADMIN_USERS_ALLOWED_ORIGINS: '*', INVITE_REDIRECT_URL: 'http://insecure.test' })[name])
    } catch (error) {
      expect((error as ConfigError).problems).toHaveLength(2)
    }
  })
})
