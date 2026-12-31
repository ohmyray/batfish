import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  cacheRemoteStylesheet,
  clearRemoteStylesheetUrlCache,
  getCacheControlMaxAgeMs,
  getCachedRemoteStylesheet,
  loadRemoteStylesheet
} from '../../../packages/core/src/build/css/remote-stylesheet';
import { asMock } from '../../test-util/mock';

vi.mock('got', () => ({ default: vi.fn() }));

const got = await import('got');
const mockGot = asMock(got.default);

describe('remote-stylesheet', () => {
  let cacheDir: string;
  const originalCacheDir = process.env.BATFISH_CACHE_DIR;

  beforeEach(() => {
    cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-remote-css-'));
    process.env.BATFISH_CACHE_DIR = cacheDir;
    clearRemoteStylesheetUrlCache();
    mockGot.mockReset();
  });

  afterEach(() => {
    if (originalCacheDir === undefined) {
      delete process.env.BATFISH_CACHE_DIR;
    } else {
      process.env.BATFISH_CACHE_DIR = originalCacheDir;
    }
    fs.rmSync(cacheDir, { recursive: true, force: true });
  });

  test('parses Cache-Control max-age and treats no-cache as stale', () => {
    expect(getCacheControlMaxAgeMs('public, max-age=3600')).toBe(3600000);
    expect(getCacheControlMaxAgeMs('max-age=10, no-cache')).toBe(0);
    expect(getCacheControlMaxAgeMs('no-store')).toBe(0);
    expect(getCacheControlMaxAgeMs(undefined)).toBe(0);
  });

  test('caches processed remote stylesheets in memory until cleared', () => {
    cacheRemoteStylesheet('https://example.com/a.css', { css: '.a{}' });
    expect(getCachedRemoteStylesheet('https://example.com/a.css')).toEqual({
      css: '.a{}'
    });
    clearRemoteStylesheetUrlCache();
    expect(
      getCachedRemoteStylesheet('https://example.com/a.css')
    ).toBeUndefined();
  });

  test('downloads and persists remote stylesheets, then reuses fresh disk entries', async () => {
    const url = 'https://example.com/remote.css';
    mockGot.mockResolvedValue({
      body: '.remote { color: red; }',
      headers: { etag: '"v1"', 'cache-control': 'max-age=3600' }
    });

    const first = await loadRemoteStylesheet(url);
    expect(first.body).toBe('.remote { color: red; }');
    expect(mockGot).toHaveBeenCalledTimes(1);
    expect(mockGot).toHaveBeenCalledWith(
      url,
      expect.objectContaining({ headers: {}, throwHttpErrors: false })
    );

    clearRemoteStylesheetUrlCache();
    const second = await loadRemoteStylesheet(url);
    expect(second.body).toBe('.remote { color: red; }');
    expect(mockGot).toHaveBeenCalledTimes(1);
  });

  test('revalidates stale entries with ETag and throws on HTTP errors', async () => {
    const url = 'https://example.com/stale.css';
    mockGot
      .mockResolvedValueOnce({
        body: '.stale{}',
        headers: { etag: '"v2"', 'cache-control': 'max-age=0' }
      })
      .mockResolvedValueOnce({ statusCode: 304, headers: {} });
    await loadRemoteStylesheet(url);
    clearRemoteStylesheetUrlCache();
    const revalidated = await loadRemoteStylesheet(url);
    expect(revalidated.body).toBe('.stale{}');
    expect(mockGot.mock.calls[1][1].headers['if-none-match']).toBe('"v2"');

    clearRemoteStylesheetUrlCache();
    mockGot.mockResolvedValueOnce({ statusCode: 404, body: 'missing' });
    await expect(
      loadRemoteStylesheet('https://example.com/missing.css')
    ).rejects.toThrow('could not be downloaded');
  });
});
