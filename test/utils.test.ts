'use strict';

import {
  capitalize,
  cloneDeep,
  escapeRegExp,
  isEmpty,
  kebabCase
} from '../packages/core/src/shared/helpers';

describe('utils', () => {
  test('capitalize lowercases the rest like lodash capitalize', () => {
    expect(capitalize('writing static HTML')).toBe('Writing static html');
    expect(capitalize('apple')).toBe('Apple');
    expect(capitalize('')).toBe('');
  });

  test('kebabCase handles camelCase, acronyms, and digits', () => {
    expect(kebabCase('namesOfHorses')).toBe('names-of-horses');
    expect(kebabCase('XMLHttpRequest')).toBe('xml-http-request');
    expect(kebabCase('foo2Bar')).toBe('foo-2-bar');
    expect(kebabCase('abc123def')).toBe('abc-123-def');
    expect(kebabCase('Foo_Bar')).toBe('foo-bar');
    expect(kebabCase('')).toBe('');
  });

  test('cloneDeep copies nested objects and handles cycles', () => {
    const original: any = {
      nested: { list: [1, { value: 'x' }], regexp: /ab+/gi },
      date: new Date(123)
    };
    original.self = original;
    const copy = cloneDeep(original);
    expect(copy).not.toBe(original);
    expect(copy.nested).not.toBe(original.nested);
    expect(copy.nested.list).not.toBe(original.nested.list);
    expect(copy.nested.list[1]).not.toBe(original.nested.list[1]);
    expect(copy.nested.regexp).toEqual(original.nested.regexp);
    expect(copy.nested.regexp).not.toBe(original.nested.regexp);
    expect(copy.date).toEqual(original.date);
    expect(copy.self).toBe(copy);
  });

  test('isEmpty covers collections and arrays', () => {
    expect(isEmpty(undefined)).toBe(true);
    expect(isEmpty(null)).toBe(true);
    expect(isEmpty([])).toBe(true);
    expect(isEmpty(['a'])).toBe(false);
    expect(isEmpty('')).toBe(true);
    expect(isEmpty('a')).toBe(false);
    expect(isEmpty({})).toBe(true);
    expect(isEmpty({ a: 1 })).toBe(false);
    expect(isEmpty(0)).toBe(true);
  });

  test('escapeRegExp escapes special characters', () => {
    expect(escapeRegExp('/a[b].c*')).toBe('/a\\[b\\]\\.c\\*');
  });
});
