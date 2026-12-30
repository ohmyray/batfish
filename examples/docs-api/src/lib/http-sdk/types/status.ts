/**
 * HTTP methods accepted by {@link HttpClient.request}.
 */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD';

/**
 * Common HTTP status codes for {@link HttpResponse.status} checks.
 */
export enum HttpStatus {
  /** Request succeeded. */
  Ok = 200,
  /** A new resource was created. */
  Created = 201,
  /** Request succeeded with no response body. */
  NoContent = 204,
  /** The request was malformed. */
  BadRequest = 400,
  /** Authentication is required or has failed. */
  Unauthorized = 401,
  /** The caller lacks permission. */
  Forbidden = 403,
  /** The resource does not exist. */
  NotFound = 404,
  /** The server failed to process the request. */
  ServerError = 500
}
