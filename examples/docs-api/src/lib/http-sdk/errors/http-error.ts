import type { HttpRequestConfig } from '../types/request';
import type { HttpResponse } from '../types/response';

/**
 * Options passed to {@link HttpError} when creating a typed failure.
 */
export interface HttpErrorOptions {
  /** HTTP status code when the server responded. */
  status?: number;
  /** Machine-readable failure code such as `ETIMEDOUT`. */
  code?: string;
  /** Response attached when {@link HttpRequestConfig.validateStatus} rejected. */
  response?: HttpResponse;
}

/**
 * Error thrown for network, timeout, parse, and non-2xx failures.
 *
 * @example
 * ```ts
 * try {
 *   await http.get('/users');
 * } catch (error) {
 *   if (isHttpError(error)) {
 *     console.error(error.toFriendlyMessage());
 *   }
 * }
 * ```
 */
export class HttpError<TData = unknown> extends Error {
  /** Discriminator for narrowing unknown caught values. */
  readonly isHttpError = true;
  /** HTTP status code, when available. */
  readonly status?: number;
  /** Failure code such as `ETIMEDOUT`, `ENETWORK`, `EPARSE`, or `EBADSTATUS`. */
  readonly code?: string;
  /** Configuration of the failed request. */
  readonly config: HttpRequestConfig;
  /** Response that failed validation, when available. */
  readonly response?: HttpResponse<TData>;

  /**
   * Creates an HTTP error with the request context attached.
   *
   * @param message - Human-readable failure summary.
   * @param config - Configuration of the failed request.
   * @param options - Status, code, and optional response.
   */
  constructor(
    message: string,
    config: HttpRequestConfig,
    options: HttpErrorOptions = {}
  ) {
    super(message);
    this.name = 'HttpError';
    this.config = config;
    this.status = options.status;
    this.code = options.code;
    this.response = options.response as HttpResponse<TData> | undefined;
  }

  /**
   * Returns a short message suitable for UI notifications.
   *
   * @returns {string} Safe summary without request internals.
   */
  toFriendlyMessage(): string {
    if (this.code === 'ETIMEDOUT')
      return 'The request timed out. Please try again.';
    if (this.code === 'ENETWORK') return 'Unable to reach the server.';
    if (this.status) return `Request failed with status ${this.status}.`;
    return 'The request could not be completed.';
  }
}

/**
 * Type guard that narrows an unknown error to {@link HttpError}.
 *
 * @param error - Caught value from a `catch` block.
 * @returns {boolean} `true` when the value is an `HttpError`.
 * @example
 * ```ts
 * try {
 *   await get('/missing');
 * } catch (error) {
 *   if (isHttpError(error) && error.status === 404) {
 *     console.log('Not found');
 *   }
 * }
 * ```
 */
export function isHttpError(error: unknown): error is HttpError {
  return error instanceof HttpError;
}
