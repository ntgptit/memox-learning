export class UploadRejectedError extends Error {
  readonly table: string;
  readonly rowId: string;
  readonly operation: string;
  readonly code: string | null;
  readonly transactionId: number | null;

  constructor(
    details: Readonly<{
      table: string;
      rowId: string;
      operation: string;
      code?: string | null;
      message?: string;
      transactionId?: number | null;
    }>,
  ) {
    super(
      `Upload rejected: ${details.operation} ${details.table}/${details.rowId}: ${details.message ?? ''}`,
    );
    this.name = 'UploadRejectedError';
    this.table = details.table;
    this.rowId = details.rowId;
    this.operation = details.operation;
    this.code = details.code ?? null;
    this.transactionId = details.transactionId ?? null;
  }

  inTransaction(transactionId: number | undefined): UploadRejectedError {
    return new UploadRejectedError({
      table: this.table,
      rowId: this.rowId,
      operation: this.operation,
      code: this.code,
      message: this.message,
      transactionId: transactionId ?? null,
    });
  }
}

export function isPermanentPostgrestError(code: string | null | undefined): boolean {
  if (code === null || code === undefined || code === '') {
    return false;
  }
  if (code.startsWith('PGRST1') || code.startsWith('PGRST2')) {
    return true;
  }
  if (code.length !== 5) {
    return false;
  }
  return code.startsWith('22') || code.startsWith('23') || code.startsWith('42');
}
