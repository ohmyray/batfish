'use strict';

export function createLazyModule<T = any>(
  loader: () => Promise<any>
): () => Promise<T> {
  let cached: Promise<T> | undefined;
  return () => {
    if (!cached) {
      cached = loader().then((module) => module.default || module);
    }
    return cached;
  };
}
