import { ContentType } from '@aduce/aduce';
import { expect, test } from 'vitest';

import { parseAcceptHeader, resolveAccept } from './accept';
import { NotAcceptableError } from './errors';

const noCodec = 'application/pdf';
const produces = [ContentType.Json, ContentType.Csv];

test.for([
  { accept: null, expected: ['*/*'] },
  {
    accept: `${ContentType.Csv};q=0.5, ${ContentType.Html}`,
    expected: [ContentType.Html, ContentType.Csv],
  },
  { accept: `${ContentType.Csv};q=0, ${ContentType.Html}`, expected: [ContentType.Html] },
])('parses $accept in preference order', ({ accept, expected }) => {
  expect(parseAcceptHeader(accept)).toEqual(expected);
});

test.for([
  { accept: ContentType.Csv, expected: ContentType.Csv },
  { accept: 'text/*', expected: ContentType.Csv },
  { accept: null, expected: ContentType.Json },
])('answers $accept with $expected', ({ accept, expected }) => {
  expect(resolveAccept(accept, produces)).toBe(expected);
});

test('answers the default mime when the route declares no produces', () => {
  expect(resolveAccept(null, undefined)).toBe(ContentType.Json);
});

test('refuses an accept header none of the declared mimes satisfy', () => {
  expect(() => resolveAccept(ContentType.Html, produces)).toThrowError(NotAcceptableError);
});

test('negotiates on the declared mimes alone, not on which of them have a codec', () => {
  expect(resolveAccept(null, [noCodec])).toBe(noCodec);
});
