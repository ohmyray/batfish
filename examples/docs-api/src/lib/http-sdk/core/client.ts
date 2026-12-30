import { HttpError } from '../errors/http-error';
import { mergeConfig, readHeaders } from '../helpers/headers';
import { createFetchInit, readResponseBody } from '../helpers/request';
import { buildRequestUrl } from '../helpers/url';
import type {
  HttpClientOptions,
  HttpRequestConfig,
  RequestInterceptor
} from '../types/request';
import type { HttpResponse, ResponseInterceptor } from '../types/response';

/**
 * Axios-like HTTP client built on the platform `fetch` API.
 *
 * Supports interceptors, request timeouts, query serialization, JSON bodies,
 * and typed {@link HttpError} failures.
 *
 * @example
 * ```ts
 * const client = createHttpClient({ baseURL: 'https://api.example.com' });
 * const { data } = await client.get<{ id: string }>('/users/1');
 * ```
 */
export class HttpClient {
  /** Default options merged into every request. */
  readonly defaults: HttpClientOptions;
  /** Registered request interceptors, in call order. */
  private readonly requestInterceptors: RequestInterceptor[] = [];
  /** Registered response interceptors, in call order. */
  private readonly responseInterceptors: ResponseInterceptor[] = [];

  /**
   * Creates a client with shared defaults.
   *
   * @param options - Base URL, headers, timeout, and credentials settings.
   */
  constructor(options: HttpClientOptions = {}) {
    this.defaults = { ...options, headers: { ...options.headers } };
  }

  /**
   * Registers a request interceptor.
   *
   * @param interceptor - Receives the resolved config and returns a replacement.
   * @returns {Function} Removes the interceptor when called.
   */
  useRequestInterceptor(interceptor: RequestInterceptor): () => void {
    this.requestInterceptors.push(interceptor);
    return () => {
      const index = this.requestInterceptors.indexOf(interceptor);
      if (index !== -1) this.requestInterceptors.splice(index, 1);
    };
  }

  /**
   * Registers a response interceptor for successful responses.
   *
   * @param interceptor - Receives the response and returns a replacement.
   * @returns {Function} Removes the interceptor when called.
   * @see useRequestInterceptor
   */
  useResponseInterceptor(interceptor: ResponseInterceptor): () => void {
    this.responseInterceptors.push(interceptor);
    return () => {
      const index = this.responseInterceptors.indexOf(interceptor);
      if (index !== -1) this.responseInterceptors.splice(index, 1);
    };
  }

  /**
   * Sends a request and normalizes the response or throws an {@link HttpError}.
   *
   * @typeParam TResponse - Expected shape of the parsed response body.
   * @typeParam TBody - Shape of the request body.
   * @param config - Request URL, method, headers, body, and timeout.
   * @returns {Promise<HttpResponse>} Normalized response after interceptors.
   * @throws {HttpError} On network, timeout, parse, or status validation errors.
   * @example
   * ```ts
   * const response = await client.request<User>({
   *   url: '/users',
   *   method: 'POST',
   *   data: { name: 'Ada' }
   * });
   * ```
   */
  async request<TResponse = unknown, TBody = unknown>(
    config: HttpRequestConfig<TBody>
  ): Promise<HttpResponse<TResponse>> {
    let resolved = mergeConfig(this.defaults, config);
    for (const interceptor of this.requestInterceptors) {
      resolved = await interceptor(resolved);
    }

    const url = buildRequestUrl(resolved);
    const controller = new AbortController();
    const timeout = resolved.timeout ?? 0;
    const timeoutId =
      timeout > 0 ? setTimeout(() => controller.abort(), timeout) : undefined;
    const signal = resolved.signal
      ? AbortSignal.any([resolved.signal, controller.signal])
      : controller.signal;
    const init = createFetchInit(resolved, signal);

    let response: Response;
    try {
      response = await fetch(url, init);
    } catch (error) {
      if (timeoutId) clearTimeout(timeoutId);
      const aborted = error instanceof Error && error.name === 'AbortError';
      throw new HttpError(
        aborted
          ? `Request timed out after ${timeout}ms`
          : 'Network request failed',
        resolved,
        { code: aborted ? 'ETIMEDOUT' : 'ENETWORK' }
      );
    }
    if (timeoutId) clearTimeout(timeoutId);

    const data = await readResponseBody(response, resolved);
    const result: HttpResponse<TResponse> = {
      data: data as TResponse,
      status: response.status,
      statusText: response.statusText,
      headers: readHeaders(response.headers),
      config: resolved,
      request: url
    };
    const validate =
      resolved.validateStatus ??
      ((status: number) => status >= 200 && status < 300);
    if (!validate(result.status)) {
      throw new HttpError(
        `Request failed with status ${result.status}`,
        resolved,
        {
          status: result.status,
          code: 'EBADSTATUS',
          response: result as HttpResponse
        }
      );
    }

    let current = result;
    for (const interceptor of this.responseInterceptors) {
      current = (await interceptor(current)) as HttpResponse<TResponse>;
    }
    return current;
  }

  /** Sends a `GET` request. */
  get<TResponse = unknown>(
    url: string,
    config?: Omit<HttpRequestConfig, 'url' | 'method'>
  ): Promise<HttpResponse<TResponse>> {
    return this.request<TResponse>({ ...config, url, method: 'GET' });
  }

  /** Sends a `POST` request with an optional JSON or raw body. */
  post<TResponse = unknown, TBody = unknown>(
    url: string,
    data?: TBody,
    config?: Omit<HttpRequestConfig<TBody>, 'url' | 'method' | 'data'>
  ): Promise<HttpResponse<TResponse>> {
    return this.request<TResponse, TBody>({
      ...config,
      url,
      method: 'POST',
      data
    });
  }

  /** Sends a `PUT` request that replaces a resource. */
  put<TResponse = unknown, TBody = unknown>(
    url: string,
    data?: TBody,
    config?: Omit<HttpRequestConfig<TBody>, 'url' | 'method' | 'data'>
  ): Promise<HttpResponse<TResponse>> {
    return this.request<TResponse, TBody>({
      ...config,
      url,
      method: 'PUT',
      data
    });
  }

  /** Sends a `PATCH` request that partially updates a resource. */
  patch<TResponse = unknown, TBody = unknown>(
    url: string,
    data?: TBody,
    config?: Omit<HttpRequestConfig<TBody>, 'url' | 'method' | 'data'>
  ): Promise<HttpResponse<TResponse>> {
    return this.request<TResponse, TBody>({
      ...config,
      url,
      method: 'PATCH',
      data
    });
  }

  /** Sends a `DELETE` request. */
  delete<TResponse = unknown>(
    url: string,
    config?: Omit<HttpRequestConfig, 'url' | 'method'>
  ): Promise<HttpResponse<TResponse>> {
    return this.request<TResponse>({ ...config, url, method: 'DELETE' });
  }

  /** Sends a `HEAD` request with no response body. */
  head(
    url: string,
    config?: Omit<HttpRequestConfig, 'url' | 'method'>
  ): Promise<HttpResponse<null>> {
    return this.request<null>({
      ...config,
      url,
      method: 'HEAD',
      responseType: 'text'
    });
  }
}
