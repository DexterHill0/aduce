export const BODYLESS_STATUS = {
  NoContent: 204,
  ResetContent: 205,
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
export const DEFAULT_PRODUCES: readonly string[] = [ContentType.Json];
