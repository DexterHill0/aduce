/* eslint-disable no-restricted-syntax */

import type { HttpStatuses, StandardSchemaV1 } from '@aduce/aduce';
import { HttpStatus } from '@aduce/aduce';

export const RouteErrorKind = {
  Route: 'route',
  Validation: 'validation',
  MalformedBody: 'malformed-body',
  UnsupportedMediaType: 'unsupported-media-type',
  NotAcceptable: 'not-acceptable',
} as const;

export type RouteErrorKinds = (typeof RouteErrorKind)[keyof typeof RouteErrorKind];

export type RouteValidationField = 'query' | 'body' | 'params' | 'response';

/**
 * A failure a handler answers with, carrying the status the response takes.
 *
 * Throw this directly for anything a route rejects, or use one of the statics for a failure the
 * framework also raises, so a handler and aduce report the same thing the same way.
 *
 * ```ts
 * throw RouteError.validation('params', `Unknown download format "${params.format}".`);
 * throw new RouteError('That dataset is retired.', HttpStatus.Gone);
 * ```
 */
export class RouteError<TKind extends string = typeof RouteErrorKind.Route> extends Error {
  readonly kind: TKind;
  readonly status: HttpStatuses;
  /** Explains the failure, and becomes the `details` of the error response. */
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

  /**
   * Something about the request the route will not accept. Takes a message for a check a handler
   * made itself, or the issues a schema produced.
   */
  static validation(
    field: RouteValidationField,
    issues: readonly StandardSchemaV1.Issue[] | string,
  ): RouteValidationError {
    return new RouteValidationError(field, issues);
  }

  /** A body whose bytes are not the mime type they claim to be. */
  static malformedBody(mimeType: string, cause: unknown): MalformedBodyError {
    return new MalformedBodyError(mimeType, cause);
  }

  /** A request body in a mime type no codec reads. */
  static unsupportedMediaType(mimeType: string): UnsupportedMediaTypeError {
    return new UnsupportedMediaTypeError(mimeType);
  }

  /** An `Accept` naming nothing the route can answer with. */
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
    // A handler's own message becomes a single issue, so consumers read one shape.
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
      `This route cannot answer with any of the accepted mime types "${accept}". It either does not declare one in \`produces\`, or no codec encodes the ones it does.`,
      HttpStatus.NotAcceptable,
      RouteErrorKind.NotAcceptable,
    );

    this.name = 'NotAcceptableError';
    this.accept = accept;
  }
}
