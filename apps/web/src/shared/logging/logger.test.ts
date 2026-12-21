import { afterEach, describe, expect, it } from 'vitest';

import { configureLogging, createLogger, type LogRecord } from '@/shared/logging/logger';

let restore = (): void => undefined;
afterEach(() => {
  restore();
});

function capture(threshold: 'debug' | 'warn'): LogRecord[] {
  const records: LogRecord[] = [];
  restore = configureLogging({ sink: (record) => records.push(record), threshold });
  return records;
}

describe('createLogger', () => {
  it('writes named records with their level and error', () => {
    const records = capture('debug');
    const error = new Error('boom');
    createLogger('sync').error('upload failed', error);
    expect(records).toEqual([{ level: 'error', logger: 'sync', message: 'upload failed', error }]);
  });

  it('drops records below the threshold', () => {
    const records = capture('warn');
    const log = createLogger('auth');
    log.debug('noise');
    log.info('noise');
    log.warn('kept');
    expect(records.map((record) => record.message)).toEqual(['kept']);
  });

  it('restores the previous sink', () => {
    const records = capture('debug');
    restore();
    restore = (): void => undefined;
    createLogger('x').error('after restore');
    expect(records).toEqual([]);
  });
});
