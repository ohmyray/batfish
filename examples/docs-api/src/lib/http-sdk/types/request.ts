import type { HttpMethod } from './status';

/**
 * HTTP request and response header map.
 */
export interface HttpHeaders {
  /** Header name mapped to its string value. */
  [name: string]: string;
}

/**
 * Query parameter values supported by {@link HttpRequestConfig.params}.
 */
export type HttpQueryValue = string | number | boolean | null | undefined;

/**
 * Default options applied to every request created by an {@link HttpClient}.
 */
export interface HttpClientOptions {
  /** Prefix prepended to relative URLs. */
  baseURL?: string;
  /** Default headers merged with per-request headers. */
  headers?: HttpHeaders;
  /** Default timeout in milliseconds. */
  timeout?: number;
  /** Whether to include credentials on cross-origin requests. */
  withCredentials?: boolean;
}

/**
 * Configuration for a single {@link HttpClient.request} call.
 *
 * @typeParam TData - Shape of the JSON request body in `data`.
 */
export interface HttpRequestConfig<TData = unknown> {
  /** Relative or absolute request URL; combined with `baseURL` when relative. */
  url: string;
  /** HTTP method. Defaults to `'GET'`. */
  method?: HttpMethod;
  /** Prefix prepended to relative URLs. */
  baseURL?: string;
  /** Additional request headers, merged with client defaults. */
  headers?: HttpHeaders;
  /** Query parameters appended to the URL. */
  params?: Record<string, HttpQueryValue>;
  /** Request body; plain objects are serialized as JSON. */
  data?: TData;
  /** Abort timeout in milliseconds. `0` disables the timeout. */
  timeout?: number;
  /** External abort signal combined with the internal timeout signal. */
  signal?: AbortSignal;
  /** Whether to send credentials on cross-origin requests. */
  withCredentials?: boolean;
  /** Parse the response as `'json'` (default) or `'text'`. */
  responseType?: 'json' | 'text';
  /** Decide whether a status code is successful. Defaults to 2xx. */
  validateStatus?: (status: number) => boolean;
}

/**
 * Interceptor that can modify a request before it is sent.
 */
export type RequestInterceptor = (
  config: HttpRequestConfig
) => HttpRequestConfig | Promise<HttpRequestConfig>;
