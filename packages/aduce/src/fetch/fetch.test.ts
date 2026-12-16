import { expect, test, vi } from 'vitest';
import { z } from 'zod';

import {
  AduceError,
  AduceErrorKind,
  ContentType,
  defineCodec,
  definePlugin,
  type FetchEsque,
  fetch,
  HttpHeader,
  HttpMethod,
  HttpStatus,
} from '../index';

const baseUrl = 'https://api.test';

const serve = (response: Response) => vi.fn<FetchEsque>(async () => response);

const sentRequest = (customFetchImpl: ReturnType<typeof serve>) => {
  const [input, init] = customFetchImpl.mock.lastCall ?? [];

  return new Request(input ?? '', init);
};

test('encodes the body, sets the negotiated headers and decodes the response', async () => {
  const customFetchImpl = serve(Response.json({ id: '1' }));

  const { data } = await fetch('/items/:id', {
    baseUrl,
    method: HttpMethod.Post,
    params: { id: '1' },
    body: { name: 'x' },
    customFetchImpl,
  });
  const request = sentRequest(customFetchImpl);

  expect(data).toEqual({ id: '1' });
  expect(request.url).toBe(`${baseUrl}/items/1`);
  expect(request.headers.get(HttpHeader.Accept)).toBe(ContentType.Json);
  expect(request.headers.get(HttpHeader.ContentType)).toBe(ContentType.Json);
  await expect(request.json()).resolves.toEqual({ name: 'x' });
});

test('validates the response against its schema', async () => {
  const call = fetch('/items', {
    baseUrl,
    method: HttpMethod.Get,
    schemas: { response: z.object({ id: z.string() }) },
    customFetchImpl: serve(Response.json({ id: 1 })),
  });

  await expect(call).rejects.toMatchObject({
    kind: AduceErrorKind.Validation,
    status: HttpStatus.Ok,
  });
});

test('sends the body schema input rather than its output', async () => {
  const customFetchImpl = serve(Response.json(null));

  await fetch('/items', {
    baseUrl,
    method: HttpMethod.Post,
    schemas: {
      body: z.object({ name: z.string() }).transform((value) => ({ ...value, added: true })),
    },
    body: { name: 'x' },
    customFetchImpl,
  });

  await expect(sentRequest(customFetchImpl).json()).resolves.toEqual({ name: 'x' });
});

test('leaves a body schema default to the receiving side', async () => {
  const customFetchImpl = serve(Response.json(null));

  await fetch('/items', {
    baseUrl,
    method: HttpMethod.Post,
    schemas: { body: z.object({ limit: z.number().default(10) }) },
    body: {},
    customFetchImpl,
  });

  await expect(sentRequest(customFetchImpl).json()).resolves.toEqual({});
});

test('sends a body the schema would reject, leaving the failure to the receiving side', async () => {
  const customFetchImpl = serve(Response.json(null));

  await fetch('/items', {
    baseUrl,
    method: HttpMethod.Post,
    schemas: { body: z.object({ name: z.string().min(1) }) },
    body: { name: '' },
    customFetchImpl,
  });

  await expect(sentRequest(customFetchImpl).json()).resolves.toEqual({ name: '' });
});

test('parses a failed response through the error schema', async () => {
  const call = fetch('/items', {
    baseUrl,
    method: HttpMethod.Get,
    schemas: { error: z.object({ code: z.string() }) },
    customFetchImpl: serve(Response.json({ code: 'missing' }, { status: HttpStatus.NotFound })),
  });

  await expect(call).rejects.toMatchObject({
    kind: AduceErrorKind.Http,
    status: HttpStatus.NotFound,
    details: { code: 'missing' },
  });
});

test('reports an error body the error schema rejects as a validation failure', async () => {
  const call = fetch('/items', {
    baseUrl,
    method: HttpMethod.Get,
    schemas: { error: z.object({ code: z.string() }) },
    customFetchImpl: serve(
      Response.json({ unexpected: true }, { status: HttpStatus.InternalServerError }),
    ),
  });

  await expect(call).rejects.toMatchObject({
    kind: AduceErrorKind.Validation,
    status: HttpStatus.InternalServerError,
  });
});

test('leaves a 3xx out of the error schema, as it describes no failure', async () => {
  const call = fetch('/items', {
    baseUrl,
    method: HttpMethod.Get,
    // An error schema has to be present for `issues` to show it was never applied.
    schemas: { error: z.object({ code: z.string() }) },
    customFetchImpl: serve(
      new Response(null, {
        status: HttpStatus.NotModified,
        // A 304 will copy the headers of the 200 it's replacing so a content type is echoed even if
        // the response carries no body.
        headers: { [HttpHeader.ContentType]: ContentType.Json },
      }),
    ),
  });

  await expect(call).rejects.toMatchObject({
    kind: AduceErrorKind.Http,
    status: HttpStatus.NotModified,
    details: undefined,
    issues: undefined,
  });
});

test('leaves a failure that can carry no body out of the error schema', async () => {
  const call = fetch('/items', {
    baseUrl,
    method: HttpMethod.Head,
    schemas: { error: z.object({ code: z.string() }) },
    customFetchImpl: serve(
      new Response(null, {
        status: HttpStatus.NotFound,
        headers: { [HttpHeader.ContentType]: ContentType.Json },
      }),
    ),
  });

  await expect(call).rejects.toMatchObject({
    kind: AduceErrorKind.Http,
    status: HttpStatus.NotFound,
    details: undefined,
    issues: undefined,
  });
});

test('hands the error back with `throw: false`', async () => {
  const result = await fetch('/items', {
    baseUrl,
    method: HttpMethod.Get,
    throw: false,
    customFetchImpl: serve(new Response(null, { status: HttpStatus.ServiceUnavailable })),
  });

  expect(result).toEqual({ data: null, error: expect.any(AduceError) });
});

test('refuses a response in a mime type the call did not ask for', async () => {
  const call = fetch('/items', {
    baseUrl,
    method: HttpMethod.Get,
    customFetchImpl: serve(
      new Response('a,b', { headers: { [HttpHeader.ContentType]: ContentType.Csv } }),
    ),
  });

  await expect(call).rejects.toMatchObject({
    kind: AduceErrorKind.Http,
    message: expect.stringContaining(ContentType.Csv),
  });
});

test('resolves a bodyless status without decoding', async () => {
  const { data } = await fetch('/items', {
    baseUrl,
    method: HttpMethod.Delete,
    customFetchImpl: serve(new Response(null, { status: HttpStatus.NoContent })),
  });

  expect(data).toBeUndefined();
});

test.for([
  { cause: new TypeError('fetch failed'), kind: AduceErrorKind.Network },
  { cause: new DOMException('Aborted', 'AbortError'), kind: AduceErrorKind.Aborted },
  { cause: new DOMException('Timed out', 'TimeoutError'), kind: AduceErrorKind.Aborted },
])('classifies a rejected fetch caused by $cause.name as $kind', async ({ cause, kind }) => {
  const call = fetch('/items', {
    baseUrl,
    method: HttpMethod.Get,
    customFetchImpl: vi.fn<FetchEsque>().mockRejectedValue(cause),
  });

  await expect(call).rejects.toMatchObject({ kind, cause });
});

const abortCause = new DOMException('Aborted', 'AbortError');

const abortingPlugin = definePlugin({
  id: 'test:aborting',
  name: 'Aborting hook',
  version: '0.1.0',
  hooks: {
    onRequest: () => {
      throw abortCause;
    },
  },
});

const abortingCodec = defineCodec({
  id: 'test:aborting-codec',
  name: 'Aborting codec',
  mimeTypes: [ContentType.Json],
  serialize: (): string => {
    throw abortCause;
  },
  deserialize: (source) => source.json(),
});

test.for([
  {
    where: 'an onRequest hook',
    options: { plugins: [abortingPlugin] },
  },
  {
    where: 'the request codec',
    options: { method: HttpMethod.Post, body: { a: 1 }, codecs: [abortingCodec] },
  },
])('classifies an abort thrown by $where as aborted', async ({ options }) => {
  const call = fetch('/items', {
    baseUrl,
    method: HttpMethod.Get,
    customFetchImpl: serve(Response.json({})),
    ...options,
  });

  await expect(call).rejects.toMatchObject({
    kind: AduceErrorKind.Aborted,
    cause: abortCause,
  });
});

test('classifies an abort that lands while the body is read as aborted', async () => {
  const cause = new DOMException('Aborted', 'AbortError');
  const call = fetch('/items', {
    baseUrl,
    method: HttpMethod.Get,
    customFetchImpl: async () =>
      new Response(new ReadableStream({ start: (controller) => controller.error(cause) }), {
        headers: { [HttpHeader.ContentType]: ContentType.Json },
      }),
  });

  await expect(call).rejects.toMatchObject({ kind: AduceErrorKind.Aborted, cause });
});

test('passes the response through untouched, whatever its status', async () => {
  const response = new Response('upstream failure', { status: HttpStatus.InternalServerError });
  const customFetchImpl = serve(response);

  const envelope = await fetch('/items', {
    baseUrl,
    method: HttpMethod.Get,
    passthrough: true,
    customFetchImpl,
  });

  expect(envelope.response).toBe(response);
  // The body is handed over unread, so the stream is still the response's own.
  expect(envelope.data).toBe(response.body);
  expect(sentRequest(customFetchImpl).headers.has(HttpHeader.Accept)).toBe(false);
});

test('refuses a relative URL outside a browser without sending it', async () => {
  const customFetchImpl = serve(Response.json(null));

  await expect(fetch('/items', { method: HttpMethod.Get, customFetchImpl })).rejects.toThrowError(
    AduceError,
  );
  expect(customFetchImpl).not.toHaveBeenCalled();
});

test('resolves the decoded data alongside the response and the request', async () => {
  const envelope = await fetch('/items', {
    baseUrl,
    method: HttpMethod.Get,
    customFetchImpl: serve(Response.json([1])),
  });

  expect(envelope).toMatchObject({ data: [1], response: { status: HttpStatus.Ok } });
  expect(envelope.request.method).toBe(HttpMethod.Get);
});
