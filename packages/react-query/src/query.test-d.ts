import { type AduceError, createClient, defineRoute, HttpMethod, HttpStatus } from '@aduce/aduce';
import { useQuery } from '@tanstack/react-query';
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

test('a query reports the body as data and the failure as its own error', () => {
  // Never called, as `useQuery` needs a provider. The assertions are on its result's type.
  const read = () => {
    const result = useQuery(createRouteQueryOptions(client.getItem, { params: { id: '1' } }));

    expectTypeOf(result.data).toEqualTypeOf<{ id: string } | undefined>();
    expectTypeOf(result.error).toEqualTypeOf<AduceError<{ code: string }> | null>();
  };

  expectTypeOf(read).toBeFunction();
});

test('a query cannot capture, as its data is the decoded body', () => {
  createRouteQueryOptions(client.getItem, {
    params: { id: '1' },
    // @ts-expect-error
    capture: [HttpStatus.NotFound],
  });
});

test('a passthrough route cannot be cached', () => {
  createRouteQueryOptions(client.getItem, { params: { id: '1' } });
  // @ts-expect-error
  createRouteQueryOptions(client.download, {});
});
