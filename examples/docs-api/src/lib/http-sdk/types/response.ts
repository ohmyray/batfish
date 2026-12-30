import type { HttpRequestConfig } from './request';

/**
 * Normalized result of an HTTP request.
 *
 * @typeParam TData - Expected shape of the parsed response body.
 * @typeParam TRequest - Shape of the original request body.
 */
export interface HttpResponse<TData = unknown, TRequest = unknown> {
  /** Parsed response body. */
  data: TData;
  /** HTTP status code. */
  status: number;
  /** HTTP status text. */
  statusText: string;
  /** Response headers. */
  headers: Record<string, string>;
  /** Resolved configuration used for this request. */
  config: HttpRequestConfig<TRequest>;
  /** Final request URL, including query parameters. */
  request: string;
}

/**
 * Interceptor that can inspect or replace a successful response.
 */
export type ResponseInterceptor = (
  response: HttpResponse
) => HttpResponse | Promise<HttpResponse>;
