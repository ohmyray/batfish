import mapWithConcurrency from '../../../packages/core/src/shared/utils/map-with-concurrency';

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('mapWithConcurrency', () => {
  test('preserves input order and bounds concurrent work', async () => {
    const gates = Array.from({ length: 5 }, () => createDeferred<void>());
    let active = 0;
    let peak = 0;
    const started: number[] = [];
    const resultPromise = mapWithConcurrency(
      gates.map((_, index) => index),
      2,
      async (item, index) => {
        started.push(index);
        active += 1;
        peak = Math.max(peak, active);
        await gates[item].promise;
        active -= 1;
        return `result-${item}`;
      }
    );

    await Promise.resolve();
    expect(started).toEqual([0, 1]);
    expect(peak).toBe(2);

    gates[1].resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(peak).toBe(2);
    expect(started).toEqual([0, 1, 2]);
    expect(active).toBe(2);

    gates[0].resolve();
    gates[2].resolve();
    gates[3].resolve();
    gates[4].resolve();
    await expect(resultPromise).resolves.toEqual([
      'result-0',
      'result-1',
      'result-2',
      'result-3',
      'result-4'
    ]);
    expect(peak).toBe(2);
  });

  test('handles empty input and clamps invalid concurrency values', async () => {
    await expect(mapWithConcurrency([], 4, async () => 1)).resolves.toEqual([]);
    const calls: number[] = [];
    await expect(
      mapWithConcurrency([1, 2, 3], 0, async (item) => {
        calls.push(item);
        return item * 2;
      })
    ).resolves.toEqual([2, 4, 6]);
    expect(calls).toHaveLength(3);
  });

  test('stops taking new tasks after an error', async () => {
    const first = createDeferred<void>();
    const started: number[] = [];
    const promise = mapWithConcurrency([0, 1, 2, 3, 4], 2, async (item) => {
      started.push(item);
      if (item === 0) await first.promise;
      if (item === 1) throw new Error('failed');
      return item;
    });

    await expect(promise).rejects.toThrow('failed');
    first.resolve();
    await Promise.resolve();
    expect(started).toEqual([0, 1]);
  });
});
