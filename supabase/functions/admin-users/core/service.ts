import { AdminUsersError, fromSqlState } from './errors.ts'

export interface Logger {
  info(event: string, fields?: Record<string, unknown>): void
  warn(event: string, fields?: Record<string, unknown>): void
  error(event: string, fields?: Record<string, unknown>): void
}

/** The service_admin_* functions (migration 20261118231330), which act for a verified actor. */
export interface AdminUsersDatabase {
  /** Throws 42501 unless the actor is an admin or super admin, 53400 over the hourly ceiling. */
  inviteCheck(actor: string): Promise<void>
  inviteRecord(actor: string, userId: string, email: string): Promise<void>
}

/** What the Auth admin API says about an invitation. `exists` means the e-mail already has an account. */
export type InviteOutcome = { status: 'invited'; userId: string } | { status: 'exists' } | { status: 'rejected' }

export interface Inviter {
  invite(email: string, redirectTo: string): Promise<InviteOutcome>
}

export interface AdminUsersServiceDeps {
  db: AdminUsersDatabase
  inviter: Inviter
  config: { inviteRedirectUrl: string }
  logger: Logger
}

const MAX_EMAIL = 254
// One address with something on both sides of a single @ and a dot in the domain; Auth makes the real check.
const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/

/** The trimmed, lower-case address, or a 400 for one that cannot be an e-mail. */
export function normaliseEmail(value: unknown): string {
  if (typeof value !== 'string') throw new AdminUsersError('invalid_request', 'email is invalid.')
  const email = value.trim().toLowerCase()
  if (email.length === 0 || email.length > MAX_EMAIL || !EMAIL.test(email)) throw new AdminUsersError('invalid_request', 'email is invalid.')
  return email
}

export function createAdminUsersService(deps: AdminUsersServiceDeps) {
  const { db, inviter, logger, config } = deps

  async function guard<T>(action: () => Promise<T>): Promise<T> {
    try {
      return await action()
    } catch (error) {
      if (error instanceof AdminUsersError) throw error
      const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string' ? error.code : undefined
      throw fromSqlState(code, error instanceof Error ? error.message : 'unknown')
    }
  }

  /**
   * Invites an account by e-mail. The database says first whether this actor may (and whether they are inside the hourly
   * ceiling), so a refused caller never reaches the Auth API; the invitation is recorded after it, with the new account's id.
   */
  async function invite(actor: string, emailInput: unknown): Promise<{ userId: string }> {
    const email = normaliseEmail(emailInput)
    await guard(() => db.inviteCheck(actor))
    const outcome = await inviter.invite(email, config.inviteRedirectUrl).catch((error: unknown) => {
      throw new AdminUsersError('unavailable', 'The invitation could not be sent. Try again.', error)
    })
    if (outcome.status === 'exists') throw new AdminUsersError('conflict', 'This e-mail already has an account.')
    if (outcome.status === 'rejected') throw new AdminUsersError('invalid_request', 'This e-mail cannot be invited.')
    // The invitation is already out: a failed record is logged, not turned into a failure the admin would retry.
    await db.inviteRecord(actor, outcome.userId, email).catch((error: unknown) => logger.error('admin_users.audit_failed', { user: outcome.userId, reason: error instanceof Error ? error.message : 'unknown' }))
    logger.info('admin_users.invited', { user: outcome.userId })
    return { userId: outcome.userId }
  }

  return { invite }
}

export type AdminUsersService = ReturnType<typeof createAdminUsersService>
