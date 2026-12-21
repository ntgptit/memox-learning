export async function* combineLatest<A, B>(
  openA: (signal: AbortSignal) => AsyncIterable<A>,
  openB: (signal: AbortSignal) => AsyncIterable<B>,
  outer?: AbortSignal,
): AsyncGenerator<readonly [A, B], void, undefined> {
  if (outer?.aborted === true) {
    return;
  }
  const controller = new AbortController();
  const { signal } = controller;
  let latestA: { value: A } | undefined;
  let latestB: { value: B } | undefined;
  let version = 0;
  let finished = 0;
  let failure: { error: unknown } | undefined;
  let wake: (() => void) | undefined;

  const pump = async <T>(source: AsyncIterable<T>, set: (value: T) => void) => {
    try {
      for await (const value of source) {
        if (signal.aborted) {
          break;
        }
        set(value);
        version += 1;
        wake?.();
      }
    } catch (error: unknown) {
      failure ??= { error };
    } finally {
      finished += 1;
      wake?.();
    }
  };
  const onOuterAbort = () => {
    controller.abort();
    wake?.();
  };
  outer?.addEventListener('abort', onOuterAbort, { once: true });
  void pump(openA(signal), (value) => {
    latestA = { value };
  });
  void pump(openB(signal), (value) => {
    latestB = { value };
  });

  let seen = 0;
  try {
    for (;;) {
      if (signal.aborted) {
        return;
      }
      if (failure !== undefined) {
        throw failure.error;
      }
      if (version !== seen) {
        seen = version;
        if (latestA !== undefined && latestB !== undefined) {
          yield [latestA.value, latestB.value];
        }
        continue;
      }
      if (finished === 2) {
        return;
      }
      await new Promise<void>((resolve) => {
        wake = resolve;
      });
    }
  } finally {
    outer?.removeEventListener('abort', onOuterAbort);
    controller.abort();
  }
}
