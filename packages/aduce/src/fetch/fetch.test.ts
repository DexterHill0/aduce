import { expect, test, vi } from 'vitest';
import { z } from 'zod';

import {
  AduceError,
  AduceErrorKind,
  ContentType,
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

  const data = await fetch('/items/:id', {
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

test('refuses a request body that fails its schema without sending it', async () => {
  const customFetchImpl = serve(Response.json(null));
  const call = fetch('/items', {
    baseUrl,
    method: HttpMethod.Post,
    schemas: { body: z.object({ name: z.string().min(1) }) },
    body: { name: '' },
    customFetchImpl,
  });

  await expect(call).rejects.toMatchObject({ kind: AduceErrorKind.Validation });
  expect(customFetchImpl).not.toHaveBeenCalled();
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
  const call = fetch('/items', {
    baseUrl,
    method: HttpMethod.Delete,
    customFetchImpl: serve(new Response(null, { status: HttpStatus.NoContent })),
  });

  await expect(call).resolves.toBeUndefined();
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

  await expect(
    fetch('/items', { baseUrl, method: HttpMethod.Get, passthrough: true, customFetchImpl }),
  ).resolves.toBe(response);
  expect(sentRequest(customFetchImpl).headers.has(HttpHeader.Accept)).toBe(false);
});

test('refuses a relative URL outside a browser without sending it', async () => {
  const customFetchImpl = serve(Response.json(null));

  await expect(fetch('/items', { method: HttpMethod.Get, customFetchImpl })).rejects.toThrowError(
    AduceError,
  );
  expect(customFetchImpl).not.toHaveBeenCalled();
});

test('`raw` resolves the decoded data alongside the response', async () => {
  const envelope = await fetch.raw('/items', {
    baseUrl,
    method: HttpMethod.Get,
    customFetchImpl: serve(Response.json([1])),
  });

  expect(envelope).toMatchObject({ data: [1], response: { status: HttpStatus.Ok } });
});
