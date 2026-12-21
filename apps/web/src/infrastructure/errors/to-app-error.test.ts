import {
  AuthApiError,
  AuthRetryableFetchError,
  AuthWeakPasswordError,
  PostgrestError,
} from '@supabase/supabase-js';
import { afterEach, describe, expect, it } from 'vitest';

import { AppError } from '@/shared/errors/app-error';
import { configureLogging, createLogger, type LogRecord } from '@/shared/logging/logger';

import { reportError } from '@/infrastructure/errors/report-error';
import { toAppError } from '@/infrastructure/errors/to-app-error';

function postgrest(code: string): PostgrestError {
  return new PostgrestError({ message: 'failed', details: '', hint: '', code });
}

describe('toAppError', () => {
  it.each([
    ['invalid_credentials', 'invalidCredentials'],
    ['email_not_confirmed', 'emailNotConfirmed'],
    ['user_already_exists', 'emailAlreadyRegistered'],
    ['email_exists', 'emailAlreadyRegistered'],
    ['weak_password', 'weakPassword'],
    ['over_request_rate_limit', 'rateLimited'],
    ['session_expired', 'sessionExpired'],
    ['refresh_token_not_found', 'sessionExpired'],
    ['something_new', 'unknown'],
  ] as const)('maps the Supabase Auth code %s to %s', (code, kind) => {
    expect(toAppError(new AuthApiError('failed', 400, code)).kind).toBe(kind);
  });

  it('maps a weak-password error and a 403 without a known code', () => {
    expect(toAppError(new AuthWeakPasswordError('weak', 422, ['length'])).kind).toBe(
      'weakPassword',
    );
    expect(toAppError(new AuthApiError('forbidden', 403, undefined)).kind).toBe('unauthorized');
  });

  it.each([
    ['42501', 'unauthorized'],
    ['PGRST301', 'sessionExpired'],
    ['PGRST116', 'notFound'],
    ['23505', 'unknown'],
  ] as const)('maps the PostgREST code %s to %s', (code, kind) => {
    expect(toAppError(postgrest(code)).kind).toBe(kind);
  });

  it('classifies unreachable, aborted and timed-out requests as network', () => {
    expect(toAppError(new AuthRetryableFetchError('offline', 0)).kind).toBe('network');
    expect(toAppError(new TypeError('Failed to fetch')).kind).toBe('network');
    expect(toAppError(new DOMException('timed out', 'TimeoutError')).kind).toBe('network');
  });

  it('returns an AppError unchanged and keeps any other error as the cause', () => {
    const appError = new AppError('validation');
    expect(toAppError(appError)).toBe(appError);
    const cause = new Error('boom');
    const failure = toAppError(cause);
    expect(failure.kind).toBe('unknown');
    expect(failure.cause).toBe(cause);
  });
});

describe('reportError', () => {
  let restore = (): void => undefined;
  afterEach(() => {
    restore();
  });

  it('logs an expected failure at info without the error, an unexpected one at error with it', () => {
    const records: LogRecord[] = [];
    restore = configureLogging({ sink: (record) => records.push(record), threshold: 'debug' });
    const log = createLogger('auth');
    const cause = new Error('boom');

    expect(
      reportError(log, 'Sign-in', new AuthApiError('bad', 400, 'invalid_credentials')).kind,
    ).toBe('invalidCredentials');
    expect(reportError(log, 'Sign-in', cause).kind).toBe('unknown');

    expect(records).toEqual([
      { level: 'info', logger: 'auth', message: 'Sign-in failed: invalidCredentials' },
      { level: 'error', logger: 'auth', message: 'Sign-in failed unexpectedly', error: cause },
    ]);
  });
});
