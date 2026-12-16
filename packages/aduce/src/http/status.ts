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

export const STATUS_TEXT = {
  [HttpStatus.Ok]: 'OK',
  [HttpStatus.Created]: 'Created',
  [HttpStatus.Accepted]: 'Accepted',
  [HttpStatus.NoContent]: 'No Content',
  [HttpStatus.ResetContent]: 'Reset Content',
  [HttpStatus.PartialContent]: 'Partial Content',
  [HttpStatus.MovedPermanently]: 'Moved Permanently',
  [HttpStatus.Found]: 'Found',
  [HttpStatus.SeeOther]: 'See Other',
  [HttpStatus.NotModified]: 'Not Modified',
  [HttpStatus.TemporaryRedirect]: 'Temporary Redirect',
  [HttpStatus.PermanentRedirect]: 'Permanent Redirect',
  [HttpStatus.BadRequest]: 'Bad Request',
  [HttpStatus.Unauthorized]: 'Unauthorized',
  [HttpStatus.PaymentRequired]: 'Payment Required',
  [HttpStatus.Forbidden]: 'Forbidden',
  [HttpStatus.NotFound]: 'Not Found',
  [HttpStatus.MethodNotAllowed]: 'Method Not Allowed',
  [HttpStatus.NotAcceptable]: 'Not Acceptable',
  [HttpStatus.RequestTimeout]: 'Request Timeout',
  [HttpStatus.Conflict]: 'Conflict',
  [HttpStatus.Gone]: 'Gone',
  [HttpStatus.PreconditionFailed]: 'Precondition Failed',
  [HttpStatus.ContentTooLarge]: 'Content Too Large',
  [HttpStatus.UriTooLong]: 'URI Too Long',
  [HttpStatus.UnsupportedMediaType]: 'Unsupported Media Type',
  [HttpStatus.RangeNotSatisfiable]: 'Range Not Satisfiable',
  [HttpStatus.UnprocessableContent]: 'Unprocessable Content',
  [HttpStatus.TooManyRequests]: 'Too Many Requests',
  [HttpStatus.InternalServerError]: 'Internal Server Error',
  [HttpStatus.NotImplemented]: 'Not Implemented',
  [HttpStatus.BadGateway]: 'Bad Gateway',
  [HttpStatus.ServiceUnavailable]: 'Service Unavailable',
  [HttpStatus.GatewayTimeout]: 'Gateway Timeout',
} as const satisfies Record<HttpStatuses, string>;

export const BODYLESS_STATUS = {
  NoContent: HttpStatus.NoContent,
  ResetContent: HttpStatus.ResetContent,
} as const;

export type BodylessStatuses = (typeof BODYLESS_STATUS)[keyof typeof BODYLESS_STATUS];

export const isBodylessStatus = (status: number): status is BodylessStatuses =>
  Object.values(BODYLESS_STATUS).some((bodyless) => bodyless === status);

/**
 * Only a 4xx or 5xx error is counted as a real error. A 3xx is not as it is a possible
 * response a user _intented_ to see, such as a redirect.
 */
export const isErrorStatus = (status: number): boolean => status >= HttpStatus.BadRequest;

type SuccessStatuses = {
  [TStatus in HttpStatuses]: `${TStatus}` extends `2${string}` ? TStatus : never;
}[HttpStatuses];

/**
 * Every status in `{@link HttpStatus}` that is not a 2xx.
 *
 * A 3xx counts, as a 304 answering a conditional request, or an unfollowed redirect, is
 * a status a caller may want to handle, rather than being thrown.
 */
export type FailureStatuses = Exclude<HttpStatuses, SuccessStatuses>;
