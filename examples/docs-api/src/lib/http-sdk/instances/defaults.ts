import { HttpClient } from '../core/client';
import type { HttpClientOptions, HttpRequestConfig } from '../types/request';
import type { HttpResponse } from '../types/response';

/**
 * Creates a standalone {@link HttpClient} with shared defaults.
 *
 * @param options - Base URL, headers, timeout, and credentials settings.
 * @returns {HttpClient} A new client instance.
 * @example
 * ```ts
 * const api = createHttpClient({
 *   baseURL: 'https://api.example.com',
 *   timeout: 5000
 * });
 * ```
 * @see HttpClient
 * @since 1.0.0
 */
export function createHttpClient(options: HttpClientOptions = {}): HttpClient {
  return new HttpClient(options);
}

/** Shared default client used by the convenience functions below. */
export const http: HttpClient = createHttpClient();

/**
 * Sends a `GET` request through the shared {@link http} client.
 *
 * @param url - Relative or absolute request URL.
 * @param config - Optional headers, query parameters, and timeout.
 * @returns {Promise<HttpResponse>} Normalized response.
 * @see HttpClient.get
 */
export function get<TResponse = unknown>(
  url: string,
  config?: Omit<HttpRequestConfig, 'url' | 'method'>
): Promise<HttpResponse<TResponse>> {
  return http.get<TResponse>(url, config);
}

/**
 * Sends a `POST` request through the shared {@link http} client.
 *
 * @param url - Relative or absolute request URL.
 * @param data - JSON or raw request body.
 * @param config - Optional headers, query parameters, and timeout.
 * @returns {Promise<HttpResponse>} Normalized response.
 * @see HttpClient.post
 */
export function post<TResponse = unknown, TBody = unknown>(
  url: string,
  data?: TBody,
  config?: Omit<HttpRequestConfig<TBody>, 'url' | 'method' | 'data'>
): Promise<HttpResponse<TResponse>> {
  return http.post<TResponse, TBody>(url, data, config);
}
