import {
  ContentType,
  createClient,
  defineRoute,
  type FetchEsque,
  HttpMethod,
  HttpStatus,
} from '@aduce/aduce';
import { expect, test } from 'vitest';
import { z } from 'zod';

import type { RouteErrorInfo } from './errors';
import { RouteError, RouteErrorKind } from './errors';
import type { RequestHandler, ToErrorResponse } from './handler';
import { createRequestHandler } from './handler';

const routes = {
  report: defineRoute({ method: HttpMethod.Get, path: '/report', produces: [ContentType.Csv] }),
  remove: defineRoute({
    method: HttpMethod.Delete,
    path: '/item',
    schemas: { response: z.undefined() },
  }),
  retired: defineRoute({ method: HttpMethod.Get, path: '/retired' }),
  dated: defineRoute({
    method: HttpMethod.Post,
    path: '/dated',
    consumes: ContentType.Json,
    produces: [ContentType.Json],
    schemas: {
      body: z.object({ when: z.string() }).transform((value) => ({ when: new Date(value.when) })),
      response: z.object({ year: z.number() }),
    },
  }),
  wrapped: defineRoute({
    method: HttpMethod.Post,
    path: '/wrapped',
    consumes: ContentType.Text,
    produces: [ContentType.Json],
    schemas: {
      body: z.string().transform((value) => ({ wrapped: value })),
      response: z.object({ wrapped: z.string() }),
    },
  }),
};

const toErrorResponse: ToErrorResponse<RouteErrorInfo> = (error) => ({
  status: error.status,
  body: error,
});

const options = { toErrorResponse };

const clientFor = (handler: RequestHandler) => {
  const customFetchImpl: FetchEsque = (input, init) => handler(new Request(input, init), {});

  return createClient({ baseUrl: 'https://api.test', customFetchImpl }, routes);
};

test('a client reads the representation a handler names', async () => {
  const client = clientFor(
    createRequestHandler(
      routes.report,
      async ({ response }) => response.as(ContentType.Csv, 'a,b'),
      options,
    ),
  );

  await expect(client.report({})).resolves.toMatchObject({ data: 'a,b' });
});

test('a client reads an empty response as undefined', async () => {
  const client = clientFor(
    createRequestHandler(routes.remove, async ({ response }) => response.empty(), options),
  );

  await expect(client.remove({})).resolves.toMatchObject({ data: undefined });
});

test('a handler applies the body transform the client left alone', async () => {
  const when = '2026-01-02T03:04:05.000Z';
  const handler = createRequestHandler(
    routes.dated,
    async ({ body, response }) =>
      response.as(ContentType.Json, { year: body.when.getUTCFullYear() }),
    options,
  );

  let wireBody: unknown;

  const customFetchImpl: FetchEsque = async (input, init) => {
    const request = new Request(input, init);

    wireBody = await request.clone().json();

    return handler(request, {});
  };

  const client = createClient({ baseUrl: 'https://api.test', customFetchImpl }, routes);

  await expect(client.dated({ body: { when } })).resolves.toMatchObject({ data: { year: 2026 } });
  expect(wireBody).toEqual({ when });
});

test('a body transform that changes the shape reaches the handler intact', async () => {
  const client = clientFor(
    createRequestHandler(
      routes.wrapped,
      async ({ body, response }) => response.as(ContentType.Json, body),
      options,
    ),
  );

  await expect(client.wrapped({ body: 'x' })).resolves.toMatchObject({ data: { wrapped: 'x' } });
});

test('a handler refuses a body its schema rejects', async () => {
  const client = clientFor(
    createRequestHandler(
      routes.dated,
      async ({ body, response }) =>
        response.as(ContentType.Json, { year: body.when.getUTCFullYear() }),
      options,
    ),
  );

  await expect(client.dated({ body: { when: 1 as unknown as string } })).rejects.toMatchObject({
    status: HttpStatus.UnprocessableContent,
  });
});

test('a client receives a route failure as the mapped error body', async () => {
  const retired = new RouteError('Retired.', HttpStatus.Gone);
  const client = clientFor(
    createRequestHandler(
      routes.retired,
      async () => {
        throw retired;
      },
      options,
    ),
  );

  await expect(client.retired({})).rejects.toMatchObject({
    status: retired.status,
    details: {
      kind: RouteErrorKind.Route,
      status: retired.status,
      message: retired.message,
      details: null,
    },
  });
});
