/* eslint-disable no-restricted-syntax */

import type { HttpStatuses, StandardSchemaV1 } from '@aduce/aduce';
import { HttpStatus } from '@aduce/aduce';

export const RouteErrorKind = {
  Validation: 'validation',
  MalformedBody: 'malformed-body',
  UnsupportedMediaType: 'unsupported-media-type',
  NotAcceptable: 'not-acceptable',
} as const;

export type RouteErrorKinds = (typeof RouteErrorKind)[keyof typeof RouteErrorKind];

export class RouteError<TKind extends string = string> extends Error {
  readonly kind: TKind;
  readonly status: HttpStatuses;

  constructor(message: string, kind: TKind, status: HttpStatuses) {
    super(message);

    this.name = 'RouteError';
    this.kind = kind;
    this.status = status;
  }
}

export type RouteValidationField = 'query' | 'body' | 'params' | 'response';

export class RouteValidationError extends RouteError<typeof RouteErrorKind.Validation> {
  readonly field: RouteValidationField;
  readonly issues: readonly StandardSchemaV1.Issue[];

  constructor(field: RouteValidationField, issues: readonly StandardSchemaV1.Issue[]) {
    super(
      `Request ${field} validation failed.`,
      RouteErrorKind.Validation,
      HttpStatus.UnprocessableContent,
    );

    this.name = 'RouteValidationError';
    this.field = field;
    this.issues = issues;
  }
}

export class MalformedBodyError extends RouteError<typeof RouteErrorKind.MalformedBody> {
  readonly mimeType: string;

  constructor(mimeType: string, cause: unknown) {
    super(
      `The request body is not valid "${mimeType}".`,
      RouteErrorKind.MalformedBody,
      HttpStatus.BadRequest,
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
      RouteErrorKind.UnsupportedMediaType,
      HttpStatus.UnsupportedMediaType,
    );

    this.name = 'UnsupportedMediaTypeError';
    this.mimeType = mimeType;
  }
}

export class NotAcceptableError extends RouteError<typeof RouteErrorKind.NotAcceptable> {
  readonly accept: string;

  constructor(accept: string) {
    super(
      `No codec can produce any of the accepted mime types "${accept}".`,
      RouteErrorKind.NotAcceptable,
      HttpStatus.NotAcceptable,
    );

    this.name = 'NotAcceptableError';
    this.accept = accept;
  }
}
