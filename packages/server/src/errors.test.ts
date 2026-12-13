import { ContentType, HttpStatus } from '@aduce/aduce';
import { expect, test } from 'vitest';

import {
  MalformedBodyError,
  NotAcceptableError,
  RouteError,
  RouteErrorKind,
  RouteValidationError,
  UnsupportedMediaTypeError,
} from './errors';

const message = 'Unknown format.';

test.for([
  {
    error: RouteError.validation('params', message),
    type: RouteValidationError,
    status: HttpStatus.UnprocessableContent,
  },
  {
    error: RouteError.malformedBody(ContentType.Json, null),
    type: MalformedBodyError,
    status: HttpStatus.BadRequest,
  },
  {
    error: RouteError.unsupportedMediaType(ContentType.Xml),
    type: UnsupportedMediaTypeError,
    status: HttpStatus.UnsupportedMediaType,
  },
  {
    error: RouteError.notAcceptable(ContentType.Csv),
    type: NotAcceptableError,
    status: HttpStatus.NotAcceptable,
  },
])('$type.name answers $status', ({ error, type, status }) => {
  expect(error).toBeInstanceOf(type);
  expect(error.status).toBe(status);
});

test('a validation message becomes a single issue', () => {
  expect(RouteError.validation('params', message).issues).toEqual([{ message }]);
});

test('a plain RouteError defaults its kind and details', () => {
  expect(new RouteError(message, HttpStatus.Gone)).toMatchObject({
    kind: RouteErrorKind.Route,
    details: null,
  });
});
