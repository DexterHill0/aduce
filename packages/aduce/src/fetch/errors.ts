/* eslint-disable no-restricted-syntax -- class constructors are always function expressions under the hood */
import type { RequestContext } from '@/fetch/context';
import type { StandardSchemaV1 } from '@/standard-schema';

export declare const ERROR_SYMBOL: unique symbol;

// Errors used in types. The symbol makes the object impossible to create.
export type CompileError<T> = { readonly [ERROR_SYMBOL]: T };

export const AduceErrorKind = {
  Http: 'http',
  Validation: 'validation',
  Network: 'network',
  Plugin: 'plugin',
  Aborted: 'aborted',
} as const;

export type AduceErrorKinds = (typeof AduceErrorKind)[keyof typeof AduceErrorKind];

export type AduceErrorOptions<TDetails> = {
  status?: number;
  statusText?: string;
  kind: AduceErrorKinds;
  details?: TDetails;
  issues?: readonly StandardSchemaV1.Issue[];
  response?: Response;
  request?: RequestContext;
  cause?: unknown;
};

export class AduceError<TDetails = unknown> extends Error {
  readonly status: number;
  readonly statusText: string;
  readonly kind: AduceErrorKinds;
  readonly details: TDetails | undefined;
  readonly issues: readonly StandardSchemaV1.Issue[] | undefined;
  readonly response: Response | undefined;
  readonly request: RequestContext | undefined;

  constructor(message: string, options: AduceErrorOptions<TDetails>) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);

    this.name = 'AduceError';
    this.status = options.status ?? 0;
    this.statusText = options.statusText ?? '';
    this.kind = options.kind;
    this.details = options.details;
    this.issues = options.issues;
    this.response = options.response;
    this.request = options.request;
  }
}

/**
 * Wraps an unknown caught value into an AduceError, unless it already is one.
 */
export const toAduceError = (
  cause: unknown,
  kind: AduceErrorKinds,
  fallbackMessage: string,
  extra?: { request?: RequestContext; response?: Response },
): AduceError => {
  if (cause instanceof AduceError) {
    return cause;
  }

  const message = cause instanceof Error ? cause.message : fallbackMessage;

  return new AduceError(message, {
    kind,
    cause,
    ...(extra?.request ? { request: extra.request } : {}),
    ...(extra?.response ? { response: extra.response } : {}),
  });
};

export type HttpErrorCause = {
  kind: 'http';
  request: RequestContext;
  response: Response;
  decodedBody: unknown;
  errorSchema: StandardSchemaV1 | undefined;
};

export type ResponseValidationErrorCause = {
  kind: 'validation';
  request: RequestContext;
  response: Response;
  issues: readonly StandardSchemaV1.Issue[];
};

export type NetworkErrorCause = {
  kind: 'network';
  request: RequestContext;
  cause: unknown;
};

export type ErrorCause = HttpErrorCause | ResponseValidationErrorCause | NetworkErrorCause;

const normalizeHttpError = async (cause: HttpErrorCause): Promise<AduceError> => {
  const { request, response, decodedBody, errorSchema } = cause;
  const fallbackMessage = response.statusText || `Request failed with status ${response.status}`;

  if (!errorSchema) {
    return new AduceError(fallbackMessage, {
      status: response.status,
      statusText: response.statusText,
      kind: AduceErrorKind.Http,
      details: decodedBody,
      response,
      request,
    });
  }

  const result = await errorSchema['~standard'].validate(decodedBody);

  if (result.issues) {
    return new AduceError(fallbackMessage, {
      status: response.status,
      statusText: response.statusText,
      kind: AduceErrorKind.Validation,
      issues: result.issues,
      response,
      request,
    });
  }

  return new AduceError(fallbackMessage, {
    status: response.status,
    statusText: response.statusText,
    kind: AduceErrorKind.Http,
    details: result.value,
    response,
    request,
  });
};

const normalizeResponseValidationError = (cause: ResponseValidationErrorCause): AduceError => {
  return new AduceError('Response validation failed.', {
    status: cause.response.status,
    statusText: cause.response.statusText,
    kind: AduceErrorKind.Validation,
    issues: cause.issues,
    response: cause.response,
    request: cause.request,
  });
};

const isAbortError = (cause: unknown): boolean =>
  cause instanceof DOMException && cause.name === 'AbortError';

const normalizeNetworkError = (cause: NetworkErrorCause): AduceError =>
  toAduceError(
    cause.cause,
    isAbortError(cause.cause) ? AduceErrorKind.Aborted : AduceErrorKind.Network,
    'Network request failed.',
    { request: cause.request },
  );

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
