import type { HttpQueryValue, HttpRequestConfig } from '../types/request';

/**
 * Builds the final request URL from base URL, path, and query parameters.
 *
 * @param config - Resolved request configuration.
 * @returns {string} URL ready to pass to `fetch`.
 * @internal
 */
export function buildRequestUrl(config: HttpRequestConfig): string {
  const base = (config.baseURL ?? '').replace(/\/$/, '');
  const path = config.url.startsWith('/') ? config.url : `/${config.url}`;
  return `${base}${path}${serializeParams(config.params)}`;
}

/**
 * Serializes query parameters into a URL query string.
 *
 * @param params - Parameter map; nullish values are skipped.
 * @returns {string} Query string starting with `?`, or an empty string.
 * @internal
 */
export function serializeParams(
  params?: Record<string, HttpQueryValue>
): string {
  if (!params) return '';
  const parts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined) continue;
    parts.push(
      `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`
    );
  }
  return parts.length ? `?${parts.join('&')}` : '';
}
