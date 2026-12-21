import { expect, test, vi } from 'vitest';
import { z } from 'zod';

import {
  ContentType,
  createClient,
  definePath,
  defineRoute,
  type FetchEsque,
  HttpHeader,
  HttpMethod,
  HttpStatus,
} from '../index';

const baseUrl = 'https://api.test';
const authorization = 'Bearer token';

const { list, create } = definePath('/items', {
  list: { method: HttpMethod.Get, produces: [ContentType.Csv] },
  create: { method: HttpMethod.Post, consumes: ContentType.Text },
});

const routes = {
  list,
  create,
  getItem: defineRoute({
    method: HttpMethod.Get,
    path: '/items/:id',
    schemas: { response: z.object({ id: z.string() }) },
  }),
  export: defineRoute({
    method: HttpMethod.Get,
    path: '/items/export',
    produces: [ContentType.Csv, ContentType.Json],
  }),
};

const clientFor = (response: Response) => {
  const customFetchImpl = vi.fn<FetchEsque>(async () => response);
  const client = createClient(
    { baseUrl, headers: { [HttpHeader.Authorization]: authorization }, customFetchImpl },
    routes,
  );

  return { client, customFetchImpl };
};

test('calls a route with the shared config and its own negotiation', async () => {
  const { client, customFetchImpl } = clientFor(
    new Response(null, { status: HttpStatus.NoContent }),
  );

  await expect(client.create({ body: 'hello' })).resolves.toMatchObject({ data: undefined });

  const request = new Request(...(customFetchImpl.mock.lastCall ?? ['']));

  expect(request.method).toBe(HttpMethod.Post);
  expect(request.headers.get(HttpHeader.Authorization)).toBe(authorization);
  expect(request.headers.get(HttpHeader.ContentType)).toBe(ContentType.Text);
  await expect(request.text()).resolves.toBe('hello');
});

test('decodes a route by its own `produces` and schema', async () => {
  const csv = new Response('a,b', { headers: { [HttpHeader.ContentType]: ContentType.Csv } });

  await expect(clientFor(csv).client.list({})).resolves.toMatchObject({ data: 'a,b' });
  await expect(
    clientFor(Response.json({ id: '1' })).client.getItem({ params: { id: '1' } }),
  ).resolves.toMatchObject({ data: { id: '1' } });
});

test('asks for only the representation a call narrows `produces` to', async () => {
  const csv = new Response('a,b', { headers: { [HttpHeader.ContentType]: ContentType.Csv } });
  const { client, customFetchImpl } = clientFor(csv);

  await expect(client.export({ produces: [ContentType.Csv] })).resolves.toMatchObject({
    data: 'a,b',
  });

  const request = new Request(...(customFetchImpl.mock.lastCall ?? ['']));

  expect(request.headers.get(HttpHeader.Accept)).toBe(ContentType.Csv);
});

test('asks for every representation the route declares when a call narrows none', async () => {
  const { client, customFetchImpl } = clientFor(Response.json({ id: '1' }));

  await client.export({});

  const request = new Request(...(customFetchImpl.mock.lastCall ?? ['']));

  expect(request.headers.get(HttpHeader.Accept)).toBe(`${ContentType.Csv}, ${ContentType.Json}`);
});

test('refuses a representation outside the ones a call narrowed to', async () => {
  const { client } = clientFor(Response.json({ id: '1' }));

  await expect(client.export({ produces: [ContentType.Csv] })).rejects.toMatchObject({
    message: expect.stringContaining(ContentType.Json),
  });
});

test('resolves a route URL without calling it', () => {
  const { client, customFetchImpl } = clientFor(new Response());

  expect(client.getItem.url({ params: { id: 'a b' }, query: { page: 2 } })).toBe(
    `${baseUrl}/items/a%20b?page=2`,
  );
  expect(customFetchImpl).not.toHaveBeenCalled();
});

test('gives every operation of a path group the shared path', () => {
  expect(routes.create).toEqual({
    method: HttpMethod.Post,
    consumes: ContentType.Text,
    path: '/items',
  });
});
