import type {
  HttpClientOptions,
  HttpHeaders,
  HttpRequestConfig
} from '../types/request';

/**
 * Combines client defaults with per-request overrides.
 *
 * @param defaults - Client-level default options.
 * @param config - Request-level configuration.
 * @returns {HttpRequestConfig} Fully resolved configuration.
 * @internal
 */
export function mergeConfig(
  defaults: HttpClientOptions,
  config: HttpRequestConfig
): HttpRequestConfig {
  return {
    ...defaults,
    ...config,
    headers: mergeHeaders(defaults.headers, config.headers),
    method: config.method ?? 'GET'
  };
}

/**
 * Merges header maps with request headers taking precedence.
 *
 * @param base - Default headers.
 * @param overrides - Per-request headers.
 * @returns {HttpHeaders} Merged header map.
 * @internal
 */
export function mergeHeaders(
  base?: HttpHeaders,
  overrides?: HttpHeaders
): HttpHeaders {
  return { ...base, ...overrides };
}

/**
 * Normalizes `fetch` headers into a plain lowercase-keyed map.
 *
 * @param headers - Headers from a `fetch` response.
 * @returns {HttpHeaders} Plain header map.
 * @internal
 */
export function readHeaders(headers: Headers): HttpHeaders {
  const result: HttpHeaders = {};
  headers.forEach((value, key) => {
    result[key.toLowerCase()] = value;
  });
  return result;
}
