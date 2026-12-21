export class ObservedValue<T> {
  #value: T;
  #version = 0;
  readonly #equals: (a: T, b: T) => boolean;
  readonly #waiters = new Set<() => void>();

  constructor(initial: T, equals: (a: T, b: T) => boolean = Object.is) {
    this.#value = initial;
    this.#equals = equals;
  }

  get value(): T {
    return this.#value;
  }

  set(next: T): void {
    if (this.#equals(this.#value, next)) {
      return;
    }
    this.#value = next;
    this.#version += 1;
    for (const wake of [...this.#waiters]) {
      wake();
    }
  }

  watch(signal?: AbortSignal): AsyncIterable<T> {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- the generator below needs the cell, not its own `this`.
    const cell = this;
    return (async function* () {
      const aborted = () => signal?.aborted === true;
      if (aborted()) {
        return;
      }
      let seen = cell.#version;
      yield cell.#value;
      for (;;) {
        while (seen === cell.#version) {
          if (aborted()) {
            return;
          }
          await new Promise<void>((resolve) => {
            const wake = () => {
              cell.#waiters.delete(wake);
              signal?.removeEventListener('abort', wake);
              resolve();
            };
            cell.#waiters.add(wake);
            signal?.addEventListener('abort', wake, { once: true });
          });
        }
        seen = cell.#version;
        yield cell.#value;
      }
    })();
  }
}
