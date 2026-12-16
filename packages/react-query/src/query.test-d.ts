import { type AduceError, createClient, defineRoute, HttpMethod } from '@aduce/aduce';
import { expectTypeOf, test } from 'vitest';
import { z } from 'zod';

import type { DataOf, ErrorOf } from './client';
import { createRouteQueryOptions } from './query';

const client = createClient(
  { baseUrl: 'https://api.test' },
  {
    getItem: defineRoute({
      method: HttpMethod.Get,
      path: '/items/:id',
      schemas: { response: z.object({ id: z.string() }), error: z.object({ code: z.string() }) },
    }),
    download: defineRoute({ method: HttpMethod.Get, path: '/download', passthrough: true }),
  },
);

test('a route method gives a query its data and error types', () => {
  expectTypeOf<DataOf<typeof client.getItem>>().toEqualTypeOf<{ id: string }>();
  expectTypeOf<ErrorOf<typeof client.getItem>>().toEqualTypeOf<AduceError<{ code: string }>>();
});

test('a passthrough route cannot be cached', () => {
  createRouteQueryOptions(client.getItem, { params: { id: '1' } });
  // @ts-expect-error
  createRouteQueryOptions(client.download, {});
});
