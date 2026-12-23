import { expectTypeOf, test } from 'vitest';
import { z } from 'zod';

import { defineCodec } from '../codecs/define';
import type { MimeMatchersMustBeLiteral } from '../codecs/mime';
import type { CaptureEnvelope, RequestEnvelope } from '../fetch/execute';
import { ContentType } from '../http/content-type';
import { HttpMethod } from '../http/method';
import { HttpStatus } from '../http/status';
import type { InferPathParamRecord } from '../serializers/types';
import type { ShownError } from '../utils/compile-error';
import { createClient } from './client';
import { defineRoute, type RouteBodyNotAllowedForMethod } from './define';

const client = createClient(
  { baseUrl: 'https://api.test' },
  {
    getItem: defineRoute({
      method: HttpMethod.Get,
      path: '/items/:id',
      schemas: { response: z.object({ id: z.string() }), error: z.object({ code: z.string() }) },
    }),
  },
);

test('a bodyless method refuses a body schema', () => {
  expectTypeOf(
    defineRoute({ method: HttpMethod.Get, path: '/', schemas: { body: z.string() } }),
  ).toEqualTypeOf<ShownError<RouteBodyNotAllowedForMethod<typeof HttpMethod.Get>>>();
});

test('path params drop an extension and take a catch-all as an array', () => {
  expectTypeOf<InferPathParamRecord<string, '/a/:id/:file.json/:rest*'>>().toEqualTypeOf<{
    readonly id: string;
    readonly file: string;
    readonly rest: readonly string[];
  }>();
});

test('a route call requires its params and resolves its schema output', () => {
  expectTypeOf(client.getItem({ params: { id: '1' } })).resolves.toEqualTypeOf<
    RequestEnvelope<{ id: string }>
  >();

  expectTypeOf(
    client.getItem({ params: { id: '1' }, capture: [HttpStatus.NotFound] }),
  ).resolves.toEqualTypeOf<
    CaptureEnvelope<{ id: string }, { code: string }, typeof HttpStatus.NotFound>
  >();

  expectTypeOf(client.getItem({ params: { id: '1' }, capture: true })).resolves.toEqualTypeOf<
    CaptureEnvelope<{ id: string }, { code: string }, number>
  >();

  // @ts-expect-error
  client.getItem({});
});

test('a codec refuses a widened mime matcher', () => {
  const mimeType: string = ContentType.Csv;

  expectTypeOf(
    defineCodec({
      id: 'csv',
      name: 'CSV',
      mimeTypes: [mimeType],
      serialize: (body: string) => body,
      deserialize: (source) => source.text(),
    }),
  ).toEqualTypeOf<MimeMatchersMustBeLiteral>();
});
