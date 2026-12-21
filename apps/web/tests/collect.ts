/** Collects `source` in the background until `stop()`; leaving the loop stops the source. */
export function collect<T>(source: AsyncIterable<T>): {
  values: T[];
  stop: () => Promise<void>;
  failure: () => unknown;
} {
  const values: T[] = [];
  const state = { stopped: false };
  let failed: unknown;
  const iterator = source[Symbol.asyncIterator]();
  const done = (async () => {
    try {
      for (;;) {
        const result = await iterator.next();
        if (state.stopped || result.done === true) {
          return;
        }
        values.push(result.value);
      }
    } catch (error: unknown) {
      failed = error;
    }
  })();
  return {
    values,
    failure: () => failed,
    stop: async () => {
      state.stopped = true;
      void iterator.return?.(undefined);
      await Promise.race([done, new Promise((resolve) => setTimeout(resolve, 20))]);
    },
  };
}

/** Waits until `predicate` holds, polling the event loop; fails after one second. */
export async function waitUntil(predicate: () => boolean, what = 'the condition'): Promise<void> {
  const deadline = Date.now() + 1000;
  while (!predicate()) {
    if (Date.now() > deadline) {
      throw new Error(`Timed out waiting for ${what}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1));
  }
}

/** Lets pending work (queued watch events, heals) finish. */
export function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 30));
}
