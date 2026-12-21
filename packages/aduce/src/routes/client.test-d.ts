import { expectTypeOf, test } from 'vitest';

import type { JsonValue } from '../codecs/builtin/json';
import { ContentType } from '../http/content-type';
import { HttpMethod } from '../http/method';
import { createClient } from './client';
import { defineRoute } from './define';

const client = createClient(
  { baseUrl: 'https://api.test' },
  {
    export: defineRoute({
      method: HttpMethod.Get,
      path: '/items/export',
      produces: [ContentType.Csv, ContentType.Json],
    }),
    relay: defineRoute({ method: HttpMethod.Get, path: '/relay', passthrough: true }),
  },
);

test('narrowing `produces` resolves the one codec that mime selects', async () => {
  expectTypeOf((await client.export({ produces: [ContentType.Csv] })).data).toEqualTypeOf<string>();
  expectTypeOf(
    (await client.export({ produces: [ContentType.Json] })).data,
  ).toEqualTypeOf<JsonValue>();
});

test('a call narrowing nothing resolves every representation the route declares', async () => {
  expectTypeOf((await client.export({})).data).toEqualTypeOf<string | JsonValue>();
  expectTypeOf(
    (await client.export({ produces: [ContentType.Csv, ContentType.Json] })).data,
  ).toEqualTypeOf<string | JsonValue>();
});

test('a call may only narrow to mimes the route declares', () => {
  // @ts-expect-error
  client.export({ produces: [ContentType.Html] });
  // Narrowing to nothing at all would send an empty `Accept`.
  // @ts-expect-error
  client.export({ produces: [] });
});

test('a passthrough route takes no `produces`, as it negotiates nothing', () => {
  // @ts-expect-error
  client.relay({ produces: [ContentType.Csv] });
});
