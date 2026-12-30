import { HttpError } from '../errors/http-error';
import type { HttpHeaders, HttpRequestConfig } from '../types/request';

/**
 * Creates `fetch` options from a resolved request configuration.
 *
 * @param config - Resolved request configuration.
 * @param signal - Combined abort signal for timeouts and caller cancellation.
 * @returns {RequestInit} Options accepted by `fetch`.
 * @internal
 */
export function createFetchInit(
  config: HttpRequestConfig,
  signal: AbortSignal
): RequestInit {
  const headers: HttpHeaders = { ...config.headers };
  const init: RequestInit = {
    method: config.method ?? 'GET',
    headers,
    credentials: config.withCredentials ? 'include' : 'same-origin',
    signal
  };
  const hasBody =
    config.data !== undefined &&
    config.method !== 'GET' &&
    config.method !== 'HEAD';
  if (hasBody) {
    if (typeof config.data === 'string') {
      init.body = config.data;
    } else {
      headers['Content-Type'] = headers['Content-Type'] ?? 'application/json';
      init.body = JSON.stringify(config.data);
    }
  }
  return init;
}

/**
 * Parses a `fetch` response body as JSON or plain text.
 *
 * @param response - Raw `fetch` response.
 * @param config - Resolved request configuration.
 * @returns {Promise<unknown>} Parsed body, or `null` for an empty JSON body.
 * @throws {HttpError} When JSON parsing fails.
 * @internal
 */
export async function readResponseBody(
  response: Response,
  config: HttpRequestConfig
): Promise<unknown> {
  if (config.responseType === 'text' || config.method === 'HEAD') {
    return response.text();
  }
  const raw = await response.text();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new HttpError('Failed to parse response body', config, {
      status: response.status,
      code: 'EPARSE'
    });
  }
}
