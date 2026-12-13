import { expect, test } from 'vitest';

import { ContentType, defineCodec, formUrlEncodedCodec, jsonCodec, textCodec } from '../index';
import { findCodecForMime, getMimeType } from './match';

const noCodec = 'application/pdf';

const textBody = {
  serialize: (body: string) => body,
  deserialize: (source: Request | Response) => source.text(),
};

test.for([
  { mimeType: ContentType.Json, codec: jsonCodec },
  { mimeType: 'application/vnd.api+json', codec: jsonCodec },
  { mimeType: ContentType.Csv, codec: textCodec },
  { mimeType: ContentType.Svg, codec: textCodec },
  { mimeType: ContentType.FormUrlEncoded, codec: formUrlEncodedCodec },
  { mimeType: noCodec, codec: undefined },
])('resolves $mimeType', ({ mimeType, codec }) => {
  expect(findCodecForMime([], mimeType)).toBe(codec);
});

test('prefers a user codec over a default for the same mime', () => {
  const csv = defineCodec({ id: 'csv', name: 'CSV', mimeTypes: [ContentType.Csv], ...textBody });

  expect(findCodecForMime([csv], ContentType.Csv)).toBe(csv);
});

test('prefers an exact match over a pattern, whichever was installed later', () => {
  const anyJson = defineCodec({
    id: 'any-json',
    name: 'Any JSON',
    mimeTypes: [{ type: 'application', subtype: { wildcard: true, suffix: 'json' } }],
    ...textBody,
  });

  expect(findCodecForMime([anyJson], ContentType.Json)).toBe(jsonCodec);
});

test('reads the mime type out of a content type header', () => {
  expect(getMimeType('Text/HTML; charset=utf-8')).toBe(ContentType.Html);
});
