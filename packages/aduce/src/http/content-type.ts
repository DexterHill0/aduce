import type { Produces } from '../fetch/negotiation';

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
export const DEFAULT_PRODUCES: Produces = [ContentType.Json];
