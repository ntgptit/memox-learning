import { StateError } from '@/shared/errors/state-error';

export async function firstValueOf<T>(source: AsyncIterable<T>): Promise<T> {
  for await (const value of source) {
    return value;
  }
  throw new StateError('No element');
}
