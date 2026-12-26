import { ClassInviteError, fromSqlState } from './errors.ts'

export interface Logger {
  info(event: string, fields?: Record<string, unknown>): void
  warn(event: string, fields?: Record<string, unknown>): void
  error(event: string, fields?: Record<string, unknown>): void
}

/** Context attached to the invitation email template's `.Data` metadata. */
export interface InviteMailData {
  invite_kind: 'class'
  class_name?: string
  teacher_name?: string
}

/** Class and teacher labels read on a best-effort basis to personalise the invitation email. */
export interface ClassInviteContext {
  className?: string
  teacherName?: string
}

/** The fc_classes_* functions of migration 20261125020000, which act for a verified teacher. Each throws the database error (its `code` is the SQLSTATE). */
export interface ClassInviteDatabase {
  /** The account that owns the address, or null. */
  findInvitee(email: string): Promise<string | null>
  /** Checks the actor teaches the class and takes one place of the daily, system and resend limits: 42501, 23514 or 53400. */
  takeQuota(actor: string, classId: string, email: string, invitee: string | null): Promise<void>
  /** Gives the place back. */
  releaseQuota(actor: string): Promise<void>
  /** Records the pending invite; null when the person is already in the class. */
  createInvite(actor: string, classId: string, email: string, invitee: string | null): Promise<string | null>
  /** Optional best-effort lookup for the class name and teacher display name. */
  getInviteContext?(actor: string, classId: string): Promise<ClassInviteContext | null>
}

/** What the Auth admin API says about a mail invitation. `exists` means the address got an account in the meantime. */
export type MailOutcome = { status: 'sent' } | { status: 'exists' } | { status: 'rejected' }

export interface Mailer {
  invite(email: string, redirectTo: string, data?: InviteMailData): Promise<MailOutcome>
}

export interface ClassInviteServiceDeps {
  db: ClassInviteDatabase
  mailer: Mailer
  config: { inviteRedirectUrl: string }
  logger: Logger
}

const MAX_EMAIL = 254
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
// One address with something on both sides of a single @ and a dot in the domain; Auth makes the real check.
const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/

/** The trimmed, lower-case address, or a 400 for one that cannot be an e-mail. */
export function normaliseEmail(value: unknown): string {
  if (typeof value !== 'string') throw new ClassInviteError('invalid_request', 'email is invalid.')
  const email = value.trim().toLowerCase()
  if (email.length === 0 || email.length > MAX_EMAIL || !EMAIL.test(email)) throw new ClassInviteError('invalid_request', 'email is invalid.')
  return email
}

export function normaliseClassId(value: unknown): string {
  if (typeof value !== 'string' || !UUID.test(value)) throw new ClassInviteError('invalid_request', 'classId must be a UUID.')
  return value.toLowerCase()
}

function cleanLabel(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed === undefined || trimmed === '' ? undefined : trimmed
}

export function createClassInviteService(deps: ClassInviteServiceDeps) {
  const { db, mailer, logger, config } = deps

  async function guard<T>(action: () => Promise<T>): Promise<T> {
    try {
      return await action()
    } catch (error) {
      if (error instanceof ClassInviteError) throw error
      const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string' ? error.code : undefined
      throw fromSqlState(code, error instanceof Error ? error.message : typeof error === 'object' && error !== null && 'message' in error ? String(error.message) : 'unknown')
    }
  }

  /** Gives the place back, and never lets a failure of that hide the error that made it necessary. */
  async function release(actor: string): Promise<void> {
    await db.releaseQuota(actor).catch((error: unknown) => logger.error('class_invite.release_failed', { reason: error instanceof Error ? error.message : 'unknown' }))
  }

  async function readMailData(actor: string, classId: string): Promise<InviteMailData> {
    const context = await db.getInviteContext?.(actor, classId).catch(() => null)
    const className = cleanLabel(context?.className)
    const teacherName = cleanLabel(context?.teacherName)
    return {
      invite_kind: 'class',
      ...(className === undefined ? {} : { class_name: className }),
      ...(teacherName === undefined ? {} : { teacher_name: teacherName }),
    }
  }

  /**
   * Invites a person to a class by e-mail (E14, E20). The teacher always gets the same answer, whether the address has an account
   * (an invite waits in the app, no mail) or not (Auth mails an invitation, the invite waits for the account). The database checks first
   * that the caller teaches the class and takes a place of the limits, so a refused caller never reaches the Auth API; a place is given
   * back when no invitation was sent (E37).
   */
  async function invite(actor: string, classIdInput: unknown, emailInput: unknown): Promise<{ status: 'sent' }> {
    const classId = normaliseClassId(classIdInput)
    const email = normaliseEmail(emailInput)
    let invitee = await guard(() => db.findInvitee(email))
    await guard(() => db.takeQuota(actor, classId, email, invitee))

    try {
      if (invitee === null) {
        const mailData = await readMailData(actor, classId)
        const outcome = await mailer.invite(email, config.inviteRedirectUrl, mailData).catch((error: unknown) => {
          throw new ClassInviteError('unavailable', 'The invitation could not be sent. Try again.', error)
        })
        if (outcome.status === 'rejected') throw new ClassInviteError('invalid_request', 'This e-mail cannot be invited.')
        // Someone signed up with the address after the lookup: the invite goes to that account, as for any account.
        if (outcome.status === 'exists') invitee = await guard(() => db.findInvitee(email))
        if (outcome.status === 'exists' && invitee === null) throw new ClassInviteError('unavailable', 'The invitation could not be sent. Try again.')
      }
    } catch (error) {
      await release(actor)
      throw error
    }

    try {
      await guard(() => db.createInvite(actor, classId, email, invitee))
    } catch (error) {
      // An account got no mail: nothing was sent, so the place is given back. A mail is out already: the place stays used.
      if (invitee !== null) await release(actor)
      throw error
    }
    logger.info('class_invite.sent', { class: classId, account: invitee !== null })
    return { status: 'sent' }
  }

  return { invite }
}

export type ClassInviteService = ReturnType<typeof createClassInviteService>
