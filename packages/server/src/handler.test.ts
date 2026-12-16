import {
  AduceError,
  AduceErrorKind,
  ContentType,
  defineRoute,
  HttpHeader,
  HttpMethod,
  HttpStatus,
} from '@aduce/aduce';
import { expect, test } from 'vitest';
import { z } from 'zod';

import type { RouteErrorInfo } from './errors';
import { RouteError, RouteErrorInfoKind, RouteErrorKind } from './errors';
import type { ToErrorResponse } from './handler';
import { createRequestHandler } from './handler';

const route = defineRoute({
  method: HttpMethod.Post,
  path: '/items/:id',
  produces: [ContentType.Json, ContentType.Csv],
  schemas: { body: z.object({ name: z.string() }) },
});

const bodyless = defineRoute({ method: HttpMethod.Post, path: '/items' });

const retired = new RouteError('Retired.', HttpStatus.Gone, RouteErrorKind.Route, { since: 2020 });

const toErrorResponse: ToErrorResponse<RouteErrorInfo> = (error) => ({
  status: error.status,
  body: error,
});

const options = { toErrorResponse };

const post = (body: BodyInit | null, headers: HeadersInit = {}) =>
  new Request('https://api.test/items/1', { method: HttpMethod.Post, body, headers });

const postJson = (body: unknown, headers: HeadersInit = {}) =>
  post(JSON.stringify(body), { [HttpHeader.ContentType]: ContentType.Json, ...headers });

test('answers with the representation the handler names', async () => {
  const handler = createRequestHandler(
    route,
    async ({ body, params, response }) => {
      response.setStatus(HttpStatus.Created);

      return response.as(ContentType.Csv, `${params.id},${body.name}`);
    },
    options,
  );

  const response = await handler(postJson({ name: 'x' }), { id: '1' });

  expect(response.status).toBe(HttpStatus.Created);
  expect(response.headers.get(HttpHeader.ContentType)).toBe(ContentType.Csv);
  await expect(response.text()).resolves.toBe('1,x');
});

test('tells the handler which representation was asked for', async () => {
  const handler = createRequestHandler(
    route,
    async ({ accept, response }) => response.as(ContentType.Json, { accept }),
    options,
  );

  const response = await handler(
    postJson({ name: 'x' }, { [HttpHeader.Accept]: ContentType.Csv }),
    {
      id: '1',
    },
  );

  await expect(response.json()).resolves.toEqual({ accept: ContentType.Csv });
});

test.for([
  { status: undefined, expected: HttpStatus.NoContent },
  { status: HttpStatus.ResetContent, expected: HttpStatus.ResetContent },
  { status: HttpStatus.Ok, expected: HttpStatus.InternalServerError },
])('answers an empty response under $status with $expected', async ({ status, expected }) => {
  const handler = createRequestHandler(
    bodyless,
    async ({ response }) => {
      if (status) {
        response.setStatus(status);
      }

      return response.empty();
    },
    options,
  );

  const response = await handler(post(null), {});

  expect(response.status).toBe(expected);
});

test('encodes a null body rather than answering empty', async () => {
  const handler = createRequestHandler(
    bodyless,
    async ({ response }) => response.as(ContentType.Json, null),
    options,
  );

  const response = await handler(post(null), {});

  expect(response.status).toBe(HttpStatus.Ok);
  await expect(response.json()).resolves.toBeNull();
});

test.for([
  {
    request: postJson({ name: 1 }),
    status: HttpStatus.UnprocessableContent,
    kind: RouteErrorKind.Validation,
  },
  {
    request: post('{', { [HttpHeader.ContentType]: ContentType.Json }),
    status: HttpStatus.BadRequest,
    kind: RouteErrorKind.MalformedBody,
  },
  {
    request: post('x', { [HttpHeader.ContentType]: ContentType.Text }),
    status: HttpStatus.UnsupportedMediaType,
    kind: RouteErrorKind.UnsupportedMediaType,
  },
])('refuses a bad request body with $status', async ({ request, status, kind }) => {
  const handler = createRequestHandler(route, async ({ response }) => response.empty(), options);

  const response = await handler(request, { id: '1' });

  expect(response.status).toBe(status);
  await expect(response.json()).resolves.toMatchObject({ kind, status });
});

test('treats a POST with no content type as having no body', async () => {
  const handler = createRequestHandler(
    bodyless,
    async ({ body, response }) => response.as(ContentType.Json, { received: body === undefined }),
    options,
  );

  const response = await handler(post(new Uint8Array([1])), {});

  await expect(response.json()).resolves.toEqual({ received: true });
});

test('answers a RouteError with its status and details, echoing the request id', async () => {
  const handler = createRequestHandler(
    bodyless,
    async () => {
      throw retired;
    },
    options,
  );

  const response = await handler(post(null, { [HttpHeader.RequestId]: 'abc' }), {});

  expect(response.status).toBe(retired.status);
  expect(response.headers.get(HttpHeader.RequestId)).toBe('abc');
  await expect(response.json()).resolves.toEqual({
    kind: RouteErrorKind.Route,
    status: retired.status,
    message: retired.message,
    details: retired.details,
  });
});

test.for([
  { status: HttpStatus.Unauthorized, expected: HttpStatus.Unauthorized },
  { status: HttpStatus.Ok, expected: HttpStatus.InternalServerError },
])('relays an upstream $status as $expected', async ({ status, expected }) => {
  const handler = createRequestHandler(
    bodyless,
    async () => {
      throw new AduceError('Upstream failed.', {
        kind: AduceErrorKind.Http,
        response: new Response(null, { status }),
      });
    },
    options,
  );

  const response = await handler(post(null), {});

  expect(response.status).toBe(expected);
  await expect(response.json()).resolves.toMatchObject({
    kind: RouteErrorInfoKind.Upstream,
    statusText: '',
  });
});

test('reports a handler that threw as unhandled, not as an upstream failure', async () => {
  const handler = createRequestHandler(
    bodyless,
    async () => {
      throw new Error('a bug in the handler');
    },
    options,
  );

  const response = await handler(post(null), {});

  expect(response.status).toBe(HttpStatus.InternalServerError);
  await expect(response.json()).resolves.toMatchObject({
    kind: RouteErrorInfoKind.Unhandled,
    message: 'Internal Server Error',
  });
});

test('lets toErrorResponse shape the status and body', async () => {
  const handler = createRequestHandler(
    bodyless,
    async () => {
      throw retired;
    },
    {
      toErrorResponse: (error, { requestId }) => ({
        status: HttpStatus.BadRequest,
        body: { kind: error.kind, requestId },
      }),
    },
  );

  const response = await handler(post(null, { [HttpHeader.RequestId]: 'abc' }), {});

  expect(response.status).toBe(HttpStatus.BadRequest);
  await expect(response.json()).resolves.toEqual({ kind: RouteErrorKind.Route, requestId: 'abc' });
});

test('passes a passthrough route the request and its own response', async () => {
  const handler = createRequestHandler(
    defineRoute({ method: HttpMethod.Post, path: '/upload', passthrough: true }),
    async ({ request }) => new Response(request.body, { status: HttpStatus.Accepted }),
    options,
  );

  const response = await handler(post('raw bytes'), {});

  expect(response.status).toBe(HttpStatus.Accepted);
  await expect(response.text()).resolves.toBe('raw bytes');
});
