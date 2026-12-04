export const HttpStatus = {
  Ok: 200,
  Created: 201,
  Accepted: 202,
  NoContent: 204,
  ResetContent: 205,
  PartialContent: 206,
  MovedPermanently: 301,
  Found: 302,
  SeeOther: 303,
  NotModified: 304,
  TemporaryRedirect: 307,
  PermanentRedirect: 308,
  BadRequest: 400,
  Unauthorized: 401,
  PaymentRequired: 402,
  Forbidden: 403,
  NotFound: 404,
  MethodNotAllowed: 405,
  NotAcceptable: 406,
  RequestTimeout: 408,
  Conflict: 409,
  Gone: 410,
  PreconditionFailed: 412,
  ContentTooLarge: 413,
  UriTooLong: 414,
  UnsupportedMediaType: 415,
  RangeNotSatisfiable: 416,
  UnprocessableContent: 422,
  TooManyRequests: 429,
  InternalServerError: 500,
  NotImplemented: 501,
  BadGateway: 502,
  ServiceUnavailable: 503,
  GatewayTimeout: 504,
} as const;

export type HttpStatuses = (typeof HttpStatus)[keyof typeof HttpStatus];

export const BODYLESS_STATUS = {
  NoContent: HttpStatus.NoContent,
  ResetContent: HttpStatus.ResetContent,
} as const;

export type BodylessStatuses = (typeof BODYLESS_STATUS)[keyof typeof BODYLESS_STATUS];

export const HttpHeader = {
  Accept: 'accept',
  Allow: 'allow',
  Authorization: 'authorization',
  CacheControl: 'cache-control',
  ContentType: 'content-type',
} as const;

export type HttpHeaders = (typeof HttpHeader)[keyof typeof HttpHeader];

export const ContentType = {
  Json: 'application/json',
  Text: 'text/plain',
  Html: 'text/html',
  Css: 'text/css',
  Csv: 'text/csv',
  JavaScript: 'text/javascript',
  Xml: 'application/xml',
  Xhtml: 'application/xhtml+xml',
  Svg: 'image/svg+xml',
  FormUrlEncoded: 'application/x-www-form-urlencoded',
  MultipartFormData: 'multipart/form-data',
  OctetStream: 'application/octet-stream',
} as const;

export type ContentTypes = (typeof ContentType)[keyof typeof ContentType];

export const DEFAULT_CONTENT_TYPE = ContentType.Json;

export type DefaultContentType = typeof ContentType.Json;

// Both default to JSON so both directions (a request and response) are handled
// with the same codec.

/**
 * A route with no `consumes` specified defaults to JSON, as does `produces`.
 */
export const DEFAULT_CONSUMES: string = ContentType.Json;
/**
 * A route with no `produces` specified defaults to JSON, as does `consumes`.
 */
export const DEFAULT_PRODUCES: readonly [string, ...string[]] = [ContentType.Json];
