import { ContentType } from '@aduce/aduce';
import { expect, test } from 'vitest';

import { parseAccept, resolveAcceptedMimeType } from './accept';
import { NotAcceptableError } from './errors';

const noCodec = 'application/pdf';
const produces = [ContentType.Json, ContentType.Csv];

test.for([
  { accept: null, expected: [ContentType.Json] },
  {
    accept: `${ContentType.Csv};q=0.5, ${ContentType.Html}`,
    expected: [ContentType.Html, ContentType.Csv],
  },
  { accept: `${ContentType.Csv};q=0, ${ContentType.Html}`, expected: [ContentType.Html] },
])('parses $accept in preference order', ({ accept, expected }) => {
  expect(parseAccept(accept)).toEqual(expected);
});

test.for([
  { accept: ContentType.Csv, expected: ContentType.Csv },
  { accept: ContentType.Html, expected: ContentType.Json },
  { accept: null, expected: ContentType.Json },
])('answers $accept with $expected', ({ accept, expected }) => {
  expect(resolveAcceptedMimeType(accept, produces, [])).toBe(expected);
});

test('skips a declared mime that has no codec', () => {
  expect(resolveAcceptedMimeType(noCodec, [noCodec, ContentType.Csv], [])).toBe(ContentType.Csv);
});

test('refuses a route none of whose mimes can be encoded', () => {
  expect(() => resolveAcceptedMimeType(null, [noCodec], [])).toThrowError(NotAcceptableError);
});

test.fails('answers a type wildcard with the first matching mime', () => {
  expect(resolveAcceptedMimeType('text/*', produces, [])).toBe(ContentType.Csv);
});
