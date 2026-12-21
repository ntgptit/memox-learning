function sameSecret(given: string, expected: string): boolean {
  if (given.length !== expected.length) return false
  let difference = 0
  for (let index = 0; index < given.length; index += 1) difference |= given.charCodeAt(index) ^ expected.charCodeAt(index)
  return difference === 0
}

/** Whether the request carries the shared secret as its bearer token, compared in constant time. */
export function bearerMatches(request: Request, secret: string): boolean {
  const bearer = /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
  return bearer !== undefined && secret !== '' && sameSecret(bearer, secret)
}
