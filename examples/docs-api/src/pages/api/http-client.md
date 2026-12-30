# HTTP Client SDK

Axios-style HTTP client built on `fetch`, generated from the JSDoc comments across `src/lib/http-sdk/` by `docsApiPlugin`. Each section selects exports from individual modules in the SDK directory tree.

*This page is generated from TypeScript source JSDoc comments by `npm run build-docs`. Do not edit it by hand; update the source comments and regenerate it.*

## Status and methods

HTTP verbs and common status codes.

### `HttpMethod`

HTTP methods accepted by `HttpClient.request`.

```ts
type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD';
```

### `HttpStatus`

Common HTTP status codes for `HttpResponse.status` checks.

| Member | Value | Description |
| --- | --- | --- |
| `Ok` | `200` | Request succeeded. |
| `Created` | `201` | A new resource was created. |
| `NoContent` | `204` | Request succeeded with no response body. |
| `BadRequest` | `400` | The request was malformed. |
| `Unauthorized` | `401` | Authentication is required or has failed. |
| `Forbidden` | `403` | The caller lacks permission. |
| `NotFound` | `404` | The resource does not exist. |
| `ServerError` | `500` | The server failed to process the request. |

## Request configuration

Headers, query values, client defaults, and interceptors.

### `HttpHeaders`

HTTP request and response header map.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `[name: string]: string` | `[name: string]: string` | Header name mapped to its string value. |

### `HttpQueryValue`

Query parameter values supported by `HttpRequestConfig.params`.

```ts
type HttpQueryValue = string | number | boolean | null | undefined;
```

### `HttpClientOptions`

Default options applied to every request created by an `HttpClient`.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `baseURL?` | `string` | Prefix prepended to relative URLs. |
| `headers?` | `HttpHeaders` | Default headers merged with per-request headers. |
| `timeout?` | `number` | Default timeout in milliseconds. |
| `withCredentials?` | `boolean` | Whether to include credentials on cross-origin requests. |

### `HttpRequestConfig`

Configuration for a single `HttpClient.request` call.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `url` | `string` | Relative or absolute request URL; combined with `baseURL` when relative. |
| `method?` | `HttpMethod` | HTTP method. Defaults to `'GET'`. |
| `baseURL?` | `string` | Prefix prepended to relative URLs. |
| `headers?` | `HttpHeaders` | Additional request headers, merged with client defaults. |
| `params?` | `Record<string, HttpQueryValue>` | Query parameters appended to the URL. |
| `data?` | `TData` | Request body; plain objects are serialized as JSON. |
| `timeout?` | `number` | Abort timeout in milliseconds. `0` disables the timeout. |
| `signal?` | `AbortSignal` | External abort signal combined with the internal timeout signal. |
| `withCredentials?` | `boolean` | Whether to send credentials on cross-origin requests. |
| `responseType?` | `'json' \| 'text'` | Parse the response as `'json'` (default) or `'text'`. |
| `validateStatus?` | `(status: number) => boolean` | Decide whether a status code is successful. Defaults to 2xx. |

### `RequestInterceptor`

Interceptor that can modify a request before it is sent.

```ts
type RequestInterceptor = (
  config: HttpRequestConfig
) => HttpRequestConfig | Promise<HttpRequestConfig>;
```

### `HttpErrorOptions`

Options passed to `HttpError` when creating a typed failure.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `status?` | `number` | HTTP status code when the server responded. |
| `code?` | `string` | Machine-readable failure code such as `ETIMEDOUT`. |
| `response?` | `HttpResponse` | Response attached when `HttpRequestConfig.validateStatus` rejected. |

## Responses

Normalized response shape and response interceptors.

### `HttpResponse`

Normalized result of an HTTP request.

| Member | Type / Signature | Description |
| --- | --- | --- |
| `data` | `TData` | Parsed response body. |
| `status` | `number` | HTTP status code. |
| `statusText` | `string` | HTTP status text. |
| `headers` | `Record<string, string>` | Response headers. |
| `config` | `HttpRequestConfig<TRequest>` | Resolved configuration used for this request. |
| `request` | `string` | Final request URL, including query parameters. |

### `ResponseInterceptor`

Interceptor that can inspect or replace a successful response.

```ts
type ResponseInterceptor = (
  response: HttpResponse
) => HttpResponse | Promise<HttpResponse>;
```

## Client and errors

The HTTP client class and its typed error model.

### `HttpClient`

Axios-like HTTP client built on the platform `fetch` API.

Supports interceptors, request timeouts, query serialization, JSON bodies, and typed `HttpError` failures.

```ts
class HttpClient
```

**Methods**

| Member | Signature | Description |
| --- | --- | --- |
| `constructor` | `constructor(options: HttpClientOptions = {})` | Creates a client with shared defaults. |
| `useRequestInterceptor` | `useRequestInterceptor(interceptor: RequestInterceptor): () => void` | Registers a request interceptor. |
| `useResponseInterceptor` | `useResponseInterceptor(interceptor: ResponseInterceptor): () => void` | Registers a response interceptor for successful responses. |
| `request` | `request<TResponse = unknown, TBody = unknown>( config: HttpRequestConfig<TBody> ): Promise<HttpResponse<TResponse>>` | Sends a request and normalizes the response or throws an `HttpError`. |
| `get` | `get<TResponse = unknown>( url: string, config?: Omit<HttpRequestConfig, 'url' \| 'method'> ): Promise<HttpResponse<TResponse>>` | Sends a `GET` request. |
| `post` | `post<TResponse = unknown, TBody = unknown>( url: string, data?: TBody, config?: Omit<HttpRequestConfig<TBody>, 'url' \| 'method' \| 'data'> ): Promise<HttpResponse<TResponse>>` | Sends a `POST` request with an optional JSON or raw body. |
| `put` | `put<TResponse = unknown, TBody = unknown>( url: string, data?: TBody, config?: Omit<HttpRequestConfig<TBody>, 'url' \| 'method' \| 'data'> ): Promise<HttpResponse<TResponse>>` | Sends a `PUT` request that replaces a resource. |
| `patch` | `patch<TResponse = unknown, TBody = unknown>( url: string, data?: TBody, config?: Omit<HttpRequestConfig<TBody>, 'url' \| 'method' \| 'data'> ): Promise<HttpResponse<TResponse>>` | Sends a `PATCH` request that partially updates a resource. |
| `delete` | `delete<TResponse = unknown>( url: string, config?: Omit<HttpRequestConfig, 'url' \| 'method'> ): Promise<HttpResponse<TResponse>>` | Sends a `DELETE` request. |
| `head` | `head( url: string, config?: Omit<HttpRequestConfig, 'url' \| 'method'> ): Promise<HttpResponse<null>>` | Sends a `HEAD` request with no response body. |

**Properties**

| Member | Signature | Description |
| --- | --- | --- |
| `defaults` | `readonly defaults: HttpClientOptions` | Default options merged into every request. |
| `requestInterceptors` | `private readonly requestInterceptors: RequestInterceptor[] = []` | Registered request interceptors, in call order. |
| `responseInterceptors` | `private readonly responseInterceptors: ResponseInterceptor[] = []` | Registered response interceptors, in call order. |

### `HttpError`

Error thrown for network, timeout, parse, and non-2xx failures.

```ts
class HttpError<TData = unknown> extends Error
```

**Methods**

| Member | Signature | Description |
| --- | --- | --- |
| `constructor` | `constructor( message: string, config: HttpRequestConfig, options: HttpErrorOptions = {} )` | Creates an HTTP error with the request context attached. |
| `toFriendlyMessage` | `toFriendlyMessage(): string` | Returns a short message suitable for UI notifications. |

**Properties**

| Member | Signature | Description |
| --- | --- | --- |
| `isHttpError` | `readonly isHttpError = true` | Discriminator for narrowing unknown caught values. |
| `status` | `readonly status?: number` | HTTP status code, when available. |
| `code` | `readonly code?: string` | Failure code such as `ETIMEDOUT`, `ENETWORK`, `EPARSE`, or `EBADSTATUS`. |
| `config` | `readonly config: HttpRequestConfig` | Configuration of the failed request. |
| `response` | `readonly response?: HttpResponse<TData>` | Response that failed validation, when available. |

### `isHttpError`

Type guard that narrows an unknown error to `HttpError`.

```ts
isHttpError(error: unknown): error is HttpError
```

**Parameters**

- `error` — Caught value from a `catch` block.

**Returns** `boolean` — `true` when the value is an `HttpError`.

**Example**

```ts
try {
  await get('/missing');
} catch (error) {
  if (isHttpError(error) && error.status === 404) {
    console.log('Not found');
  }
}
```

## Factory and convenience helpers

Create a client or use the shared default instance.

### `createHttpClient`

Creates a standalone `HttpClient` with shared defaults.

```ts
createHttpClient(options: HttpClientOptions = {}): HttpClient
```

**Parameters**

- `options` — Base URL, headers, timeout, and credentials settings.

**Returns** `HttpClient` — A new client instance.

**Example**

```ts
const api = createHttpClient({
  baseURL: 'https://api.example.com',
  timeout: 5000
});
```

**See also**

- HttpClient

**Since** `1.0.0`

### `http`

Shared default client used by the convenience functions below.

Value: `createHttpClient()`

### `get`

Sends a `GET` request through the shared `http` client.

```ts
get<TResponse = unknown>(
  url: string,
  config?: Omit<HttpRequestConfig, 'url' | 'method'>
): Promise<HttpResponse<TResponse>>
```

**Parameters**

- `url` — Relative or absolute request URL.
- `config` — Optional headers, query parameters, and timeout.

**Returns** `Promise<HttpResponse>` — Normalized response.

**See also**

- HttpClient.get

### `post`

Sends a `POST` request through the shared `http` client.

```ts
post<TResponse = unknown, TBody = unknown>(
  url: string,
  data?: TBody,
  config?: Omit<HttpRequestConfig<TBody>, 'url' | 'method' | 'data'>
): Promise<HttpResponse<TResponse>>
```

**Parameters**

- `url` — Relative or absolute request URL.
- `data` — JSON or raw request body.
- `config` — Optional headers, query parameters, and timeout.

**Returns** `Promise<HttpResponse>` — Normalized response.

**See also**

- HttpClient.post
