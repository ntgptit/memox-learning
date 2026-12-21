import { describe, expect, it } from 'vitest';

import {
  isPermanentPostgrestError,
  UploadRejectedError,
} from '@/infrastructure/powersync/upload-rejection';

describe('isPermanentPostgrestError', () => {
  it.each(['22P02', '23505', '23503', '42501', '42P01', 'PGRST116', 'PGRST204'])(
    '%s is permanent',
    (code) => {
      expect(isPermanentPostgrestError(code)).toBe(true);
    },
  );

  it.each(['PGRST301', '40001', '57014', '08006', '', null, undefined, '2350'])(
    '%s is retryable',
    (code) => {
      expect(isPermanentPostgrestError(code)).toBe(false);
    },
  );
});

describe('UploadRejectedError', () => {
  it('carries the transaction it was rejected in', () => {
    const error = new UploadRejectedError({
      table: 'decks',
      rowId: 'd1',
      operation: 'PUT',
      code: '23505',
    });
    const placed = error.inTransaction(7);
    expect(placed).toMatchObject({ table: 'decks', rowId: 'd1', code: '23505', transactionId: 7 });
    expect(error.transactionId).toBeNull();
  });
});
