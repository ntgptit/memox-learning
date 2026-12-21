const EMAIL_SHAPE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/

export function isInvitableEmail(value: string): boolean {
  const email = value.trim()
  return email.length <= 254 && EMAIL_SHAPE.test(email)
}
