import type { HttpStatuses, StandardSchemaV1 } from '@aduce/aduce';
import { AduceError, HttpStatus, STATUS_TEXT } from '@aduce/aduce';
import type { NoProperties } from '@aduce/aduce/internal';

export const RouteErrorKind = {
  Route: 'route',
  Validation: 'validation',
  MalformedBody: 'malformed-body',
  UnsupportedMediaType: 'unsupported-media-type',
  NotAcceptable: 'not-acceptable',
} as const;

export type RouteErrorKinds = (typeof RouteErrorKind)[keyof typeof RouteErrorKind];

/**
 * Every `kind` a `{@link RouteErrorInfo}` can carry.
 */
export const RouteErrorInfoKind = {
  ...RouteErrorKind,
  /** A call the handler made failed, as opposed to the handler itself throwing. */
  Upstream: 'upstream',
  Unhandled: 'unhandled',
} as const;

export type RouteErrorInfoKinds = (typeof RouteErrorInfoKind)[keyof typeof RouteErrorInfoKind];

export type RouteValidationField = 'query' | 'body' | 'params' | 'response';

/**
 * An arror a handler can throw, carrying the status the response will take.
 *
 * Throw this directly for anything a route rejects, or use one of the statics.
 *
 * ```ts
 * throw RouteError.validation('params', `Unknown download format "${params.format}".`);
 * throw new RouteError('That dataset is retired.', HttpStatus.Gone);
 * ```
 */
export class RouteError<TKind extends string = typeof RouteErrorKind.Route> extends Error {
  readonly kind: TKind;
  readonly status: HttpStatuses;
  /** Explains the failure, and reaches `toErrorResponse` as the `details` of a `route` failure. */
  readonly details: unknown;

  constructor(
    message: string,
    status: HttpStatuses,
    kind: TKind = RouteErrorKind.Route as TKind,
    details: unknown = null,
  ) {
    super(message);

    this.name = 'RouteError';
    this.kind = kind;
    this.status = status;
    this.details = details;
  }

  static validation(
    field: RouteValidationField,
    issues: readonly StandardSchemaV1.Issue[] | string,
  ): RouteValidationError {
    return new RouteValidationError(field, issues);
  }

  static malformedBody(mimeType: string, cause: unknown): MalformedBodyError {
    return new MalformedBodyError(mimeType, cause);
  }

  static unsupportedMediaType(mimeType: string): UnsupportedMediaTypeError {
    return new UnsupportedMediaTypeError(mimeType);
  }

  static notAcceptable(accept: string): NotAcceptableError {
    return new NotAcceptableError(accept);
  }
}

export class RouteValidationError extends RouteError<typeof RouteErrorKind.Validation> {
  readonly field: RouteValidationField;
  readonly issues: readonly StandardSchemaV1.Issue[];

  constructor(field: RouteValidationField, issues: readonly StandardSchemaV1.Issue[] | string) {
    super(
      `Request ${field} validation failed.`,
      HttpStatus.UnprocessableContent,
      RouteErrorKind.Validation,
    );

    this.name = 'RouteValidationError';
    this.field = field;
    this.issues = typeof issues === 'string' ? [{ message: issues }] : issues;
  }
}

export class MalformedBodyError extends RouteError<typeof RouteErrorKind.MalformedBody> {
  readonly mimeType: string;

  constructor(mimeType: string, cause: unknown) {
    super(
      `The request body is not valid "${mimeType}".`,
      HttpStatus.BadRequest,
      RouteErrorKind.MalformedBody,
    );

    this.name = 'MalformedBodyError';
    this.mimeType = mimeType;
    this.cause = cause;
  }
}

export class UnsupportedMediaTypeError extends RouteError<
  typeof RouteErrorKind.UnsupportedMediaType
> {
  readonly mimeType: string;

  constructor(mimeType: string) {
    super(
      `No codec handles the request mime type "${mimeType}".`,
      HttpStatus.UnsupportedMediaType,
      RouteErrorKind.UnsupportedMediaType,
    );

    this.name = 'UnsupportedMediaTypeError';
    this.mimeType = mimeType;
  }
}

export class NotAcceptableError extends RouteError<typeof RouteErrorKind.NotAcceptable> {
  readonly accept: string;

  constructor(accept: string) {
    super(
      `This route cannot answer with any of the accepted mime types "${accept}", as it declares none of them in \`produces\`.`,
      HttpStatus.NotAcceptable,
      RouteErrorKind.NotAcceptable,
    );

    this.name = 'NotAcceptableError';
    this.accept = accept;
  }
}

type ErrorInfoOf<TKind extends RouteErrorInfoKinds, TExtra> = {
  readonly kind: TKind;
  /**
   * The status Aduce would usually respond with. The `status` returned from the mapper is what is actually sent.
   */
  readonly status: HttpStatuses;
  /**
   * The error message. This is safe to send as this is simply the status text.
   */
  readonly message: string;
} & TExtra;

/**
 * The failure handed to `toErrorResponse`.
 *
 * Every field is safe to send. What actually went wrong, such as a stack or a driver message, is
 * left out, as that belongs to logging rather than to the response the client reads.
 */
export type RouteErrorInfo =
  | ErrorInfoOf<
      typeof RouteErrorInfoKind.Route,
      {
        /**
         * Contains whatever a custom thrown error passed in a route handler. Whether this is safe
         * to send or not entirely depends on what data was passed into the constructor.
         */
        readonly details: unknown;
      }
    >
  | ErrorInfoOf<
      typeof RouteErrorInfoKind.Validation,
      {
        readonly field: RouteValidationField;
        /**
         * Safe to send, as it describes issues with the request the client just made.
         */
        readonly issues: readonly StandardSchemaV1.Issue[];
      }
    >
  | ErrorInfoOf<typeof RouteErrorInfoKind.MalformedBody, { readonly mimeType: string }>
  | ErrorInfoOf<typeof RouteErrorInfoKind.UnsupportedMediaType, { readonly mimeType: string }>
  | ErrorInfoOf<typeof RouteErrorInfoKind.NotAcceptable, { readonly accept: string }>
  | ErrorInfoOf<
      typeof RouteErrorInfoKind.Upstream,
      {
        /**
         * The error reason the upstream sent, which is safe to send as it describes the call this
         * route made rather than the request the client made. Empty when it sent none.
         */
        readonly statusText: string;
      }
    >
  | ErrorInfoOf<typeof RouteErrorInfoKind.Unhandled, NoProperties>;

const MAX_STATUS = 599;

/**
 * A failed call keeps the status it failed with, so an upstream `401` is not reported as a `500`.
 */
const statusOf = (error: unknown): HttpStatuses => {
  if (error instanceof RouteError) {
    return error.status;
  }

  if (
    error instanceof AduceError &&
    error.status >= HttpStatus.BadRequest &&
    error.status <= MAX_STATUS
  ) {
    return error.status as HttpStatuses;
  }

  return HttpStatus.InternalServerError;
};

/**
 * Classifies a thrown value for `toErrorResponse`.
 */
export const toRouteErrorInfo = (error: unknown): RouteErrorInfo => {
  const status = statusOf(error);
  const message = STATUS_TEXT[status];

  if (error instanceof RouteValidationError) {
    const { field, issues } = error;

    return { kind: RouteErrorInfoKind.Validation, status, message, field, issues };
  }

  if (error instanceof MalformedBodyError) {
    return {
      kind: RouteErrorInfoKind.MalformedBody,
      status,
      message,
      mimeType: error.mimeType,
    };
  }

  if (error instanceof UnsupportedMediaTypeError) {
    return {
      kind: RouteErrorInfoKind.UnsupportedMediaType,
      status,
      message,
      mimeType: error.mimeType,
    };
  }

  if (error instanceof NotAcceptableError) {
    return {
      kind: RouteErrorInfoKind.NotAcceptable,
      status,
      message,
      accept: error.accept,
    };
  }

  if (error instanceof RouteError && error.kind === RouteErrorKind.Route) {
    return {
      kind: RouteErrorInfoKind.Route,
      status,
      // The handler wrote this one to be read, so it stands in for the reason phrase.
      message: error.message,
      details: error.details,
    };
  }

  // If another fetch call is made inside the route handler, it can throw an `AduceError`
  // so this handles that branch and correctly forwards the status and message from the
  // upstream failure.
  if (error instanceof AduceError) {
    return { kind: RouteErrorInfoKind.Upstream, status, message, statusText: error.statusText };
  }

  // A subclass will have a different `kind` literal, so it will skip the above
  // branch and return here.
  return { kind: RouteErrorInfoKind.Unhandled, status, message };
};
