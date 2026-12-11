import {
  type AduceErrorBody,
  ContentType,
  createClient,
  defineRoute,
  type FetchEsque,
  HttpMethod,
  HttpStatus,
} from '@aduce/aduce';
import { expect, test } from 'vitest';
import { z } from 'zod';

import { RouteError } from './errors';
import { createRequestHandler, type RequestHandler } from './handler';

const routes = {
  report: defineRoute({ method: HttpMethod.Get, path: '/report', produces: [ContentType.Csv] }),
  remove: defineRoute({
    method: HttpMethod.Delete,
    path: '/item',
    schemas: { response: z.undefined() },
  }),
  retired: defineRoute({ method: HttpMethod.Get, path: '/retired' }),
};

const clientFor = (handler: RequestHandler) => {
  const customFetchImpl: FetchEsque = (input, init) => handler(new Request(input, init), {});

  return createClient({ baseUrl: 'https://api.test', customFetchImpl }, routes);
};

test('a client reads the representation a handler names', async () => {
  const client = clientFor(
    createRequestHandler(routes.report, async ({ response }) =>
      response.as(ContentType.Csv, 'a,b'),
    ),
  );

  await expect(client.report({})).resolves.toBe('a,b');
});

test('a client reads an empty response as undefined', async () => {
  const client = clientFor(
    createRequestHandler(routes.remove, async ({ response }) => response.empty()),
  );

  await expect(client.remove({})).resolves.toBeUndefined();
});

test('a client receives a route failure as AduceErrorBody details', async () => {
  const retired = new RouteError('Retired.', HttpStatus.Gone);
  const client = clientFor(
    createRequestHandler(routes.retired, async () => {
      throw retired;
    }),
  );

  await expect(client.retired({})).rejects.toMatchObject({
    status: retired.status,
    details: { aduce: true, message: retired.message, details: null } satisfies AduceErrorBody,
  });
});
