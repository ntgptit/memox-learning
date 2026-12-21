import type { AppError } from '@/shared/errors/app-error';
import type { Logger } from '@/shared/logging/logger';

import { toAppError } from './to-app-error';

export function reportError(logger: Logger, action: string, error: unknown): AppError {
  const failure = toAppError(error);
  if (failure.isExpected) {
    logger.info(`${action} failed: ${failure.kind}`);
    return failure;
  }
  logger.error(`${action} failed unexpectedly`, error);
  return failure;
}
