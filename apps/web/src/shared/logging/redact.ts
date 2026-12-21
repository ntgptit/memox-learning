const JWT = /eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]*/g
const EMAIL = /[^\s@"'<>()]+@[^\s@"'<>()]+\.[^\s@"'<>()]+/g
const BEARER = /\b(bearer)\s+[^\s"',;]+/gi
const SECRET_PARAM = /\b(apikey|api_key|access_token|refresh_token|token|password|code)=([^&\s"',;]+)/gi

export function redact(text: string): string {
  return text
    .replace(JWT, '[jwt]')
    .replace(BEARER, '$1 [redacted]')
    .replace(SECRET_PARAM, '$1=[redacted]')
    .replace(EMAIL, '[email]')
}
