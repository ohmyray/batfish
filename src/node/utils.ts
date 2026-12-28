'use strict';

// Small local implementations of the few lodash helpers used in Node-side
// build code. Keeping these local avoids paying the ESM startup cost of
// loading dozens of lodash-es modules for every build.

export function capitalize(value: string): string {
  if (!value) return '';
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

export function isPlainObject(value: any): value is Record<string, any> {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === null || prototype === Object.prototype;
}

export function cloneDeep<T>(value: T, seen: Map<any, any> = new Map()): T {
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Date) return new Date(value.getTime()) as any;
  if (value instanceof RegExp) {
    return new RegExp(value.source, value.flags) as any;
  }
  if (seen.has(value)) return seen.get(value);
  if (Array.isArray(value)) {
    const copy: any[] = [];
    seen.set(value, copy);
    for (let i = 0; i < value.length; i += 1) {
      copy[i] = cloneDeep(value[i], seen);
    }
    return copy as any;
  }
  if (isPlainObject(value)) {
    const copy: Record<string, any> = {};
    seen.set(value, copy);
    Object.keys(value).forEach((key) => {
      copy[key] = cloneDeep((value as any)[key], seen);
    });
    return copy as any;
  }
  return value;
}

export function escapeRegExp(value: any): string {
  return String(value).replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
}

export function isEmpty(value: any): boolean {
  if (value == null) return true;
  if (typeof value === 'string' || Array.isArray(value)) {
    return value.length === 0;
  }
  if (value instanceof Map || value instanceof Set) return value.size === 0;
  if (typeof value === 'object') return Object.keys(value).length === 0;
  return true;
}

export function kebabCase(value: any): string {
  const string = value == null ? '' : String(value);
  const words = string
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-zA-Z])(\d)/g, '$1 $2')
    .replace(/(\d)([a-zA-Z])/g, '$1 $2')
    .match(/[A-Za-z\d]+/g);
  return words ? words.map((word) => word.toLowerCase()).join('-') : '';
}
