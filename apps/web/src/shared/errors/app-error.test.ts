import { describe, expect, it } from 'vitest';

import { AppError, isAppError } from '@/shared/errors/app-error';

class ValidationFailure extends AppError {
  constructor() {
    super('validation');
  }
}

describe('AppError', () => {
  it('keeps its kind and cause', () => {
    const cause = new Error('boom');
    const error = new AppError('network', { cause });
    expect(error.kind).toBe('network');
    expect(error.cause).toBe(cause);
    expect(error).toBeInstanceOf(Error);
  });

  it('is expected for every kind except unknown', () => {
    expect(new AppError('rateLimited').isExpected).toBe(true);
    expect(new AppError('unknown').isExpected).toBe(false);
  });

  it('lets domain code subclass it', () => {
    const failure = new ValidationFailure();
    expect(isAppError(failure)).toBe(true);
    expect(failure.kind).toBe('validation');
    expect(isAppError(new Error('x'))).toBe(false);
  });
});
