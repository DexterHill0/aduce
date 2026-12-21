import type { RequestContext } from '../plugins/context';
import type { StandardSchemaV1 } from '../standard-schema';

/**
 * What went wrong, independent of where it was caught. Where it was caught is the error's class.
 */
export const AduceErrorKind = {
  Http: 'http',
  Validation: 'validation',
  Network: 'network',
  Aborted: 'aborted',
  Unknown: 'unknown',
} as const;

export type AduceErrorKinds = (typeof AduceErrorKind)[keyof typeof AduceErrorKind];

/**
 * The options required for creating a new `{@link AduceError}`.
 *
 * The status, and status text, are is read off the response rather so they can't drift.
 * `TStatus` is inferred from the response.
 */
export type AduceErrorOptions<TDetails, TStatus extends number = number> = {
  kind: AduceErrorKinds;
  details?: TDetails;
  issues?: readonly StandardSchemaV1.Issue[];
  response?: Response & { readonly status: TStatus };
  request?: RequestContext;
  cause?: unknown;
};

/**
 * Anything Aduce rejects a call with. `kind` says what went wrong. `status`, `statusText` and
 * `response` are only populated when a response arrived.
 *
 * `TStatus` narrows `status` to the statuses a caller has specified it can be.
 */
export class AduceError<TDetails = unknown, TStatus extends number = number> extends Error {
  readonly status: TStatus;
  readonly statusText: string;
  readonly kind: AduceErrorKinds;
  readonly details: TDetails | undefined;
  readonly issues: readonly StandardSchemaV1.Issue[] | undefined;
  readonly response: Response | undefined;
  readonly request: RequestContext | undefined;

  constructor(message: string, options: AduceErrorOptions<TDetails, TStatus>) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);

    this.name = 'AduceError';
    // A failure with no response has no status, and `TStatus` is `number` in that case, which the
    // constructor cannot prove from the options alone.
    this.status = (options.response?.status ?? 0) as TStatus;
    this.statusText = options.response?.statusText ?? '';
    this.kind = options.kind;
    this.details = options.details;
    this.issues = options.issues;

    // Hidden from enumeration, so if the error is printed, these two fields will be hidden.
    // They aren't really useful in logs, and may even leak sensitive info like API token or
    // auth headers.
    Object.defineProperties(this, {
      response: { value: options.response, writable: false, enumerable: false },
      request: { value: options.request, writable: false, enumerable: false },
    });
  }
}

/**
 * A hook, codec or other extension threw while Aduce was calling it. The kind still describes the
 * failure itself.
 */
export class PluginError<TDetails = unknown, TStatus extends number = number> extends AduceError<
  TDetails,
  TStatus
> {
  constructor(message: string, options: AduceErrorOptions<TDetails, TStatus>) {
    super(message, options);

    this.name = 'PluginError';
  }
}

type ErrorExtra = { request?: RequestContext; response?: Response };

const kindOf = (cause: unknown, siteKind: AduceErrorKinds): AduceErrorKinds =>
  cause instanceof DOMException &&
  // `AbortSignal.timeout` aborts with `TimeoutError` rather than `AbortError`.
  (cause.name === 'AbortError' || cause.name === 'TimeoutError')
    ? // An abort is the same abort no matter where it occurs. If `siteKind` was chosen
      // the abort would be lost
      AduceErrorKind.Aborted
    : siteKind;

const wrap = (
  ErrorClass: typeof AduceError,
  siteKind: AduceErrorKinds,
  cause: unknown,
  fallbackMessage: string,
  extra?: ErrorExtra,
): AduceError => {
  // Already classified, so rewrapping it would bury the kind and class it was given.
  if (cause instanceof AduceError) {
    return cause;
  }

  return new ErrorClass(cause instanceof Error ? cause.message : fallbackMessage, {
    kind: kindOf(cause, siteKind),
    cause,
    ...(extra?.request ? { request: extra.request } : {}),
    ...(extra?.response ? { response: extra.response } : {}),
  });
};

export const toNetworkError = (cause: unknown, fallbackMessage: string, extra?: ErrorExtra) =>
  wrap(AduceError, AduceErrorKind.Network, cause, fallbackMessage, extra);

export const toPluginError = (cause: unknown, fallbackMessage: string, extra?: ErrorExtra) =>
  wrap(PluginError, AduceErrorKind.Unknown, cause, fallbackMessage, extra);

type HttpErrorCause = {
  kind: 'http';
  request: RequestContext;
  response: Response;
  decodedBody: unknown;
  errorSchema: StandardSchemaV1 | undefined;
};

type ResponseValidationErrorCause = {
  kind: 'validation';
  request: RequestContext;
  response: Response;
  issues: readonly StandardSchemaV1.Issue[];
};

type NetworkErrorCause = {
  kind: 'network';
  request: RequestContext;
  cause: unknown;
};

type ErrorCause = HttpErrorCause | ResponseValidationErrorCause | NetworkErrorCause;

const normalizeHttpError = async (cause: HttpErrorCause): Promise<AduceError> => {
  const { request, response, decodedBody, errorSchema } = cause;
  const validated = await errorSchema?.['~standard'].validate(decodedBody);

  return new AduceError(response.statusText || `Request failed with status ${response.status}`, {
    response,
    request,
    ...(validated?.issues
      ? { kind: AduceErrorKind.Validation, issues: validated.issues }
      : { kind: AduceErrorKind.Http, details: validated ? validated.value : decodedBody }),
  });
};

const normalizeResponseValidationError = (cause: ResponseValidationErrorCause): AduceError => {
  return new AduceError('Response validation failed.', {
    kind: AduceErrorKind.Validation,
    issues: cause.issues,
    response: cause.response,
    request: cause.request,
  });
};

const normalizeNetworkError = (cause: NetworkErrorCause): AduceError =>
  toNetworkError(cause.cause, 'Network request failed.', { request: cause.request });

export const normalizeError = (cause: ErrorCause): Promise<AduceError> | AduceError => {
  switch (cause.kind) {
    case 'http':
      return normalizeHttpError(cause);
    case 'validation':
      return normalizeResponseValidationError(cause);
    case 'network':
      return normalizeNetworkError(cause);
  }
};
