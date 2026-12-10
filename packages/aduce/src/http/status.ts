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

/** A status whose response carries no body, so a caller does not decode one. */
export const isBodylessStatus = (status: number): status is BodylessStatuses =>
  Object.values(BODYLESS_STATUS).some((bodyless) => bodyless === status);
