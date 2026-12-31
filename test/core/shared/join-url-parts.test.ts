import joinUrlParts from '../../../packages/core/src/shared/utils/join-url-parts';

describe('joinUrlParts', () => {
  test('with no arguments returns empty string', () => {
    expect(joinUrlParts()).toBe('');
  });

  test('concatenates with slashes between arguments', () => {
    expect(joinUrlParts('foo', 'bar', 'baz')).toBe('foo/bar/baz');
  });

  test('does not duplicate slashes if arguments end with them', () => {
    expect(joinUrlParts('foo/', 'bar/', 'baz')).toBe('foo/bar/baz');
  });

  test('does not duplicate slashes if arguments being with them', () => {
    expect(joinUrlParts('/foo', '/bar', '/baz', '/pit')).toBe(
      '/foo/bar/baz/pit'
    );
  });

  test('does not duplicate slashes when a trailing slash meets a leading slash', () => {
    expect(joinUrlParts('/', '/assets', '')).toBe('/assets/');
    expect(joinUrlParts('/foo/', '/bar')).toBe('/foo/bar');
    expect(joinUrlParts('http://localhost:3000', '/docs', '')).toBe(
      'http://localhost:3000/docs/'
    );
    expect(joinUrlParts('http://localhost:3000', '', '')).toBe(
      'http://localhost:3000/'
    );
  });

  test('ends with a slash if last argument is an empty string', () => {
    expect(joinUrlParts('/baz', '')).toBe('/baz/');
  });
});
