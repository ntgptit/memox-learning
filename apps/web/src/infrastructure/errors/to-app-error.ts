import {
  isAuthError,
  isAuthRetryableFetchError,
  isAuthWeakPasswordError,
  PostgrestError,
} from '@supabase/supabase-js';

import { AppError, type AppErrorKind } from '@/shared/errors/app-error';

const authCodeKinds: Readonly<Record<string, AppErrorKind>> = {
  invalid_credentials: 'invalidCredentials',
  email_not_confirmed: 'emailNotConfirmed',
  user_already_exists: 'emailAlreadyRegistered',
  email_exists: 'emailAlreadyRegistered',
  weak_password: 'weakPassword',
  over_request_rate_limit: 'rateLimited',
  session_expired: 'sessionExpired',
  session_not_found: 'sessionExpired',
  refresh_token_not_found: 'sessionExpired',
  refresh_token_already_used: 'sessionExpired',
};

const expiredJwtCodes = new Set(['PGRST301', 'PGRST302', 'PGRST303']);

const insufficientPrivilegeCode = '42501';

const noRowCode = 'PGRST116';

function isNetworkError(error: unknown): boolean {
  if (isAuthRetryableFetchError(error)) {
    return true;
  }
  if (error instanceof TypeError) {
    return true;
  }
  return (
    error instanceof DOMException && (error.name === 'AbortError' || error.name === 'TimeoutError')
  );
}

function authKind(error: unknown): AppErrorKind {
  if (isAuthWeakPasswordError(error)) {
    return 'weakPassword';
  }
  if (!isAuthError(error)) {
    return 'unknown';
  }
  const byCode = error.code === undefined ? undefined : authCodeKinds[error.code];
  if (byCode !== undefined) {
    return byCode;
  }
  return error.status === 403 ? 'unauthorized' : 'unknown';
}

function postgrestKind(error: PostgrestError): AppErrorKind {
  if (error.code === insufficientPrivilegeCode) {
    return 'unauthorized';
  }
  if (expiredJwtCodes.has(error.code)) {
    return 'sessionExpired';
  }
  return error.code === noRowCode ? 'notFound' : 'unknown';
}

function kindOf(error: unknown): AppErrorKind {
  if (isNetworkError(error)) {
    return 'network';
  }
  if (error instanceof PostgrestError) {
    return postgrestKind(error);
  }
  return authKind(error);
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }
  return new AppError(kindOf(error), { cause: error });
}
