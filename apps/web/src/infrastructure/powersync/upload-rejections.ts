import { ObservedValue } from '@/shared/lib/observed-value';

import type { UploadRejectedError } from './upload-rejection';

const rejections = new WeakMap<object, ObservedValue<UploadRejectedError | null>>();

export function uploadRejectionOf(database: object): ObservedValue<UploadRejectedError | null> {
  let cell = rejections.get(database);
  if (cell === undefined) {
    cell = new ObservedValue<UploadRejectedError | null>(null);
    rejections.set(database, cell);
  }
  return cell;
}

export function publishUploadRejection(database: object, rejection: UploadRejectedError): void {
  uploadRejectionOf(database).set(rejection);
}

export function clearUploadRejection(database: object): void {
  rejections.get(database)?.set(null);
}
