export type SqlReader = Readonly<{ getAll<T>(sql: string, parameters?: unknown[]): Promise<T[]>; getOptional<T>(sql: string, parameters?: unknown[]): Promise<T | null> }>;
export type SqlWriter = Readonly<{ execute(sql: string, parameters?: unknown[]): Promise<unknown> }>;

export type SqlValue = string | number | null;

declare const statementTypes: unique symbol;

export type SqlStatement<Params extends readonly SqlValue[], Row> = Readonly<{
  sql: string;
  parameterCount: number;
  [statementTypes]?: readonly [Params, Row];
}>;

const leadingComment = /^(?:\s*--[^\n]*\n)*/;
const numberedParameter = /\?(\d+)/g;
const bareParameter = /\?(?!\d)/;

export function defineStatement<Params extends readonly SqlValue[], Row = never>(
  source: string,
): SqlStatement<Params, Row> {
  const sql = source.replace(leadingComment, '').trim();
  if (sql.length === 0) {
    throw new RangeError('SQL statement is empty');
  }
  if (sql.replace(/;\s*$/, '').includes(';')) {
    throw new RangeError('A SQL file holds one statement');
  }
  if (bareParameter.test(sql)) {
    throw new RangeError('SQL parameters are numbered (?1, ?2, …), never a bare ?');
  }
  const numbers = new Set([...sql.matchAll(numberedParameter)].map((match) => Number(match[1])));
  const parameterCount = numbers.size;
  for (let expected = 1; expected <= parameterCount; expected += 1) {
    if (!numbers.has(expected)) {
      throw new RangeError(
        `SQL parameters must run ?1..?${String(parameterCount)} without a gap; ?${String(expected)} is missing`,
      );
    }
  }
  return { sql, parameterCount };
}

function bind(
  statement: SqlStatement<readonly SqlValue[], unknown>,
  params: readonly SqlValue[],
): SqlValue[] {
  if (params.length !== statement.parameterCount) {
    throw new RangeError(
      `SQL statement takes ${String(statement.parameterCount)} parameters, got ${String(params.length)}`,
    );
  }
  return [...params];
}

export function queryAll<Params extends readonly SqlValue[], Row>(
  context: Pick<SqlReader, 'getAll'>,
  statement: SqlStatement<Params, Row>,
  params: Params,
): Promise<Row[]> {
  return context.getAll<Row>(statement.sql, bind(statement, params));
}

export function queryOptional<Params extends readonly SqlValue[], Row>(
  context: Pick<SqlReader, 'getOptional'>,
  statement: SqlStatement<Params, Row>,
  params: Params,
): Promise<Row | null> {
  return context.getOptional<Row>(statement.sql, bind(statement, params));
}

export function execute<Params extends readonly SqlValue[]>(
  context: SqlWriter,
  statement: SqlStatement<Params, never>,
  params: Params,
): Promise<unknown> {
  return context.execute(statement.sql, bind(statement, params));
}

export type WatchableDatabase = Readonly<{
  watch: (
    sql: string,
    parameters?: SqlValue[],
    options?: Readonly<{ signal?: AbortSignal }>,
  ) => AsyncIterable<{ rows?: { _array: readonly unknown[] } }>;
}>;

export type WatchOptions = Readonly<{ signal?: AbortSignal }>;

export async function* watchAll<Params extends readonly SqlValue[], Row>(
  database: WatchableDatabase,
  statement: SqlStatement<Params, Row>,
  params: Params,
  options: WatchOptions = {},
): AsyncGenerator<Row[], void, undefined> {
  const controller = new AbortController();
  const outer = options.signal;
  const abort = () => {
    controller.abort();
  };
  if (outer?.aborted === true) {
    return;
  }
  outer?.addEventListener('abort', abort, { once: true });
  try {
    for await (const result of database.watch(statement.sql, bind(statement, params), {
      signal: controller.signal,
    })) {
      if (controller.signal.aborted) {
        return;
      }
      yield [...(result.rows?._array ?? [])] as Row[];
    }
  } finally {
    outer?.removeEventListener('abort', abort);
    controller.abort();
  }
}

export function jsonIds(ids: Iterable<string>): SqlValue {
  return JSON.stringify([...ids]);
}
