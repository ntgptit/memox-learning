export const appErrorKinds = [
  'network',
  'validation',
  'unauthorized',
  'sessionExpired',
  'invalidCredentials',
  'emailNotConfirmed',
  'emailAlreadyRegistered',
  'weakPassword',
  'rateLimited',
  'cloudNotConfigured',
  'signedOut',
  'notFound',
  'unknown',
] as const;

export type AppErrorKind = (typeof appErrorKinds)[number];

export class AppError extends Error {
  readonly kind: AppErrorKind;

  constructor(kind: AppErrorKind, options?: ErrorOptions) {
    super(`AppError(${kind})`, options);
    this.name = 'AppError';
    this.kind = kind;
  }

  get isExpected(): boolean {
    return this.kind !== 'unknown';
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}
