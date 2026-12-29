'use strict';

import crypto from 'crypto';

// Convert arbitrary config values (including functions and regular
// expressions) into a deterministic JSON-compatible structure for hashing.
export function serializeForHash(
  value: unknown,
  seen: WeakSet<object> = new WeakSet()
): unknown {
  if (value === null) return null;
  const valueType = typeof value;
  if (valueType === 'undefined') return { $undefined: true };
  if (valueType === 'function') {
    return { $function: String(value) };
  }
  if (valueType === 'bigint') {
    return { $bigint: String(value) };
  }
  if (valueType === 'symbol') {
    return { $symbol: String(value) };
  }
  if (valueType !== 'object') return value;
  if (value instanceof Date) return { $date: value.toISOString() };
  if (value instanceof RegExp) {
    return { $regexp: value.source, flags: value.flags };
  }
  if (value instanceof URL) return { $url: value.href };
  const objectValue = value as object;
  if (seen.has(objectValue)) return { $circular: true };
  seen.add(objectValue);
  try {
    if (Array.isArray(value)) {
      return value.map((item) => serializeForHash(item, seen));
    }
    if (value instanceof Set) {
      return {
        $set: Array.from(value).map((item) => serializeForHash(item, seen))
      };
    }
    if (value instanceof Map) {
      return {
        $map: Array.from(value.entries()).map(([key, item]) => [
          serializeForHash(key, seen),
          serializeForHash(item, seen)
        ])
      };
    }
    const record = value as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    Object.keys(record)
      .sort()
      .forEach((key) => {
        result[key] = serializeForHash(record[key], seen);
      });
    return result;
  } finally {
    seen.delete(objectValue);
  }
}

export function hashStable(value: unknown): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(serializeForHash(value)))
    .digest('hex');
}
