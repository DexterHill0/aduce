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

import { RouteError, RouteErrorKind } from './errors';
import { createRequestHandler } from './handler';

const route = defineRoute({
  method: HttpMethod.Post,
  path: '/items/:id',
  produces: [ContentType.Json, ContentType.Csv],
  schemas: { body: z.object({ name: z.string() }) },
});

const bodyless = defineRoute({ method: HttpMethod.Post, path: '/items' });

const retired = new RouteError('Retired.', HttpStatus.Gone, RouteErrorKind.Route, { since: 2020 });

const post = (body: BodyInit | null, headers: HeadersInit = {}) =>
  new Request('https://api.test/items/1', { method: HttpMethod.Post, body, headers });

const postJson = (body: unknown, headers: HeadersInit = {}) =>
  post(JSON.stringify(body), { [HttpHeader.ContentType]: ContentType.Json, ...headers });

test('answers with the representation the handler names', async () => {
  const handler = createRequestHandler(route, async ({ body, params, response }) => {
    response.setStatus(HttpStatus.Created);

    return response.as(ContentType.Csv, `${params.id},${body.name}`);
  });

  const response = await handler(postJson({ name: 'x' }), { id: '1' });

  expect(response.status).toBe(HttpStatus.Created);
  expect(response.headers.get(HttpHeader.ContentType)).toBe(ContentType.Csv);
  await expect(response.text()).resolves.toBe('1,x');
});

test('tells the handler which representation was asked for', async () => {
  const handler = createRequestHandler(route, async ({ acceptedMimeType, response }) =>
    response.as(ContentType.Json, { acceptedMimeType }),
  );

  const response = await handler(
    postJson({ name: 'x' }, { [HttpHeader.Accept]: ContentType.Csv }),
    { id: '1' },
  );

  await expect(response.json()).resolves.toEqual({ acceptedMimeType: ContentType.Csv });
});

test.for([
  { status: undefined, expected: HttpStatus.NoContent },
  { status: HttpStatus.ResetContent, expected: HttpStatus.ResetContent },
  { status: HttpStatus.Ok, expected: HttpStatus.InternalServerError },
])('answers an empty response under $status with $expected', async ({ status, expected }) => {
  const handler = createRequestHandler(bodyless, async ({ response }) => {
    if (status) {
      response.setStatus(status);
    }

    return response.empty();
  });

  const response = await handler(post(null), {});

  expect(response.status).toBe(expected);
});

test('encodes a null body rather than answering empty', async () => {
  const handler = createRequestHandler(bodyless, async ({ response }) =>
    response.as(ContentType.Json, null),
  );

  const response = await handler(post(null), {});

  expect(response.status).toBe(HttpStatus.Ok);
  await expect(response.json()).resolves.toBeNull();
});

test.for([
  { request: postJson({ name: 1 }), status: HttpStatus.UnprocessableContent },
  {
    request: post('{', { [HttpHeader.ContentType]: ContentType.Json }),
    status: HttpStatus.BadRequest,
  },
  {
    request: post('x', { [HttpHeader.ContentType]: ContentType.Text }),
    status: HttpStatus.UnsupportedMediaType,
  },
])('refuses a bad request body with $status', async ({ request, status }) => {
  const handler = createRequestHandler(route, async ({ response }) => response.empty());

  const response = await handler(request, { id: '1' });

  expect(response.status).toBe(status);
  await expect(response.json()).resolves.toMatchObject({ aduce: true });
});

test('treats a POST with no content type as having no body', async () => {
  const handler = createRequestHandler(bodyless, async ({ body, response }) =>
    response.as(ContentType.Json, { received: body === undefined }),
  );

  const response = await handler(post(new Uint8Array([1])), {});

  await expect(response.json()).resolves.toEqual({ received: true });
});

test('answers a RouteError with its status and details, echoing the request id', async () => {
  const handler = createRequestHandler(bodyless, async () => {
    throw retired;
  });

  const response = await handler(post(null, { [HttpHeader.RequestId]: 'abc' }), {});

  expect(response.status).toBe(retired.status);
  expect(response.headers.get(HttpHeader.RequestId)).toBe('abc');
  await expect(response.json()).resolves.toEqual({
    aduce: true,
    message: retired.message,
    details: retired.details,
  });
});

test.for([
  {
    status: HttpStatus.Unauthorized,
    details: { code: 'expired' },
    expected: HttpStatus.Unauthorized,
    body: { code: 'expired' },
  },
  {
    status: HttpStatus.Ok,
    details: undefined,
    expected: HttpStatus.InternalServerError,
    body: { aduce: true },
  },
])('relays an upstream $status as $expected', async ({ status, details, expected, body }) => {
  const handler = createRequestHandler(bodyless, async () => {
    throw new AduceError('Upstream failed.', { kind: AduceErrorKind.Http, status, details });
  });

  const response = await handler(post(null), {});

  expect(response.status).toBe(expected);
  await expect(response.json()).resolves.toMatchObject(body);
});

test('lets toErrorResponse shape the error response', async () => {
  const handler = createRequestHandler(
    bodyless,
    async () => {
      throw retired;
    },
    {
      toErrorResponse: (error, { status, headers }) =>
        new Response(String(error === retired), { status, headers }),
    },
  );

  const response = await handler(post(null), {});

  expect(response.status).toBe(retired.status);
  await expect(response.text()).resolves.toBe('true');
});

test('passes a passthrough route the request and its own response', async () => {
  const handler = createRequestHandler(
    defineRoute({ method: HttpMethod.Post, path: '/upload', passthrough: true }),
    async ({ request }) => new Response(request.body, { status: HttpStatus.Accepted }),
  );

  const response = await handler(post('raw bytes'), {});

  expect(response.status).toBe(HttpStatus.Accepted);
  await expect(response.text()).resolves.toBe('raw bytes');
});
