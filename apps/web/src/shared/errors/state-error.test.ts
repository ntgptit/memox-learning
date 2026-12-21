import { describe, expect, it } from 'vitest';

import { StateError } from '@/shared/errors/state-error';

describe('StateError', () => {
  it('is an Error with its own name and cause', () => {
    const cause = new Error('x');
    const error = new StateError('closed', { cause });
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('StateError');
    expect(error.cause).toBe(cause);
  });
});
