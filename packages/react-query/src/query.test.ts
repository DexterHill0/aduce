import {
  AduceError,
  createClient,
  defineRoute,
  type FetchEsque,
  HttpMethod,
  HttpStatus,
} from '@aduce/aduce';
import { MutationObserver, QueryClient } from '@tanstack/react-query';
import { expect, test, vi } from 'vitest';

import { routeKey } from './keys';
import { createRouteMutationOptions } from './mutation';
import { createRouteQueryOptions, createRouteSafeQueryOptions } from './query';

const getItem = defineRoute({ method: HttpMethod.Get, path: '/items/:id' });
const createItem = defineRoute({ method: HttpMethod.Post, path: '/items' });

const clientFor = (response: Response) => {
  const customFetchImpl = vi.fn<FetchEsque>(async () => response);
  const client = createClient(
    { baseUrl: 'https://api.test', customFetchImpl },
    { getItem, createItem },
  );

  return { client, customFetchImpl };
};

test('keys a route by its method and path, scoped only when given a scope', () => {
  expect(routeKey(getItem)).toEqual([getItem.method, getItem.path]);
  expect(routeKey(getItem, { params: { id: '1' } })).toEqual([
    getItem.method,
    getItem.path,
    { params: { id: '1' }, query: undefined, body: undefined },
  ]);
});

test('a query calls the route with its options and the query signal', async () => {
  const { client, customFetchImpl } = clientFor(Response.json({ id: '1' }));

  await expect(
    new QueryClient().fetchQuery(createRouteQueryOptions(client.getItem, { params: { id: '1' } })),
  ).resolves.toEqual({ id: '1' });
  expect(customFetchImpl.mock.lastCall?.[1]?.signal).toBeInstanceOf(AbortSignal);
});

test('a safe query resolves a failure instead of rejecting', async () => {
  const { client } = clientFor(new Response(null, { status: HttpStatus.NotFound }));

  await expect(
    new QueryClient().fetchQuery(
      createRouteSafeQueryOptions(client.getItem, { params: { id: '1' } }),
    ),
  ).resolves.toMatchObject({ data: null, error: expect.any(AduceError) });
});

test('a mutation calls the route with its variables', async () => {
  const { client, customFetchImpl } = clientFor(Response.json({ id: '2' }));
  const options = createRouteMutationOptions(client.createItem);

  await expect(
    new MutationObserver(new QueryClient(), options).mutate({ body: { name: 'x' } }),
  ).resolves.toEqual({ id: '2' });
  expect(options.mutationKey).toEqual([createItem.method, createItem.path]);
  await expect(new Request(...(customFetchImpl.mock.lastCall ?? [''])).json()).resolves.toEqual({
    name: 'x',
  });
});
