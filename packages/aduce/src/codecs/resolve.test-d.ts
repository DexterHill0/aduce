import { expectTypeOf, test } from 'vitest';

import { ContentType } from '../http/content-type';
import { HttpMethod } from '../http/method';
import { createClient } from '../routes/client';
import { defineRoute } from '../routes/define';
import { shape } from '../standard-schema';
import type { JsonValue } from './builtin/json';

const client = createClient(
  { baseUrl: 'https://api.test' },
  {
    getRecords: defineRoute({
      method: HttpMethod.Get,
      path: '/records',
      produces: [ContentType.Json],
      schemas: { response: shape<Record<string, JsonValue>[]>() },
    }),
  },
);

test('a self-referential response type resolves against its codec', async () => {
  // The guard against `MimesMismatchingSchema` reaching `WidenInterfaces`, which cannot settle on
  // a type that refers to itself and so reports the route as excessively deep.
  expectTypeOf((await client.getRecords({})).data).toEqualTypeOf<Record<string, JsonValue>[]>();
});
