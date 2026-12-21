import type { CommonPowerSyncDatabase, DBGetUtils } from '@powersync/web';

import { createLogger } from '@/shared/logging/logger';

import countPendingSql from './sql/count-pending-uploads.sql?raw';
import { defineStatement, queryOptional } from './sql-statement';
import { clearUploadRejection } from './upload-rejections';

const log = createLogger('upload-queue');

export const countPendingUploads = defineStatement<[], { pending: number }>(countPendingSql);

export type UploadQueueDatabase = DBGetUtils &
  Pick<CommonPowerSyncDatabase, 'getNextCrudTransaction'>;

export function createUploadQueue(database: UploadQueueDatabase) {
  return {
    pendingCount: async (): Promise<number> => {
      const row = await queryOptional(database, countPendingUploads, []);
      return row?.pending ?? 0;
    },

    discardRejectedTransaction: async (transactionId: number): Promise<boolean> => {
      const transaction = await database.getNextCrudTransaction();
      if (transaction?.transactionId !== transactionId) {
        return false;
      }
      log.warn(
        `Discarding ${String(transaction.crud.length)} rejected change(s) at the user's request`,
      );
      await transaction.complete();
      clearUploadRejection(database);
      return true;
    },
  };
}
