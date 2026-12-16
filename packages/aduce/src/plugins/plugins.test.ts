import { expect, test, vi } from 'vitest';

import {
  AduceErrorKind,
  definePlugin,
  type FetchEsque,
  fetch,
  HttpHeader,
  HttpMethod,
  HttpStatus,
  PluginError,
} from '../index';

const baseUrl = 'https://api.test';
const replacedUrl = 'https://replaced.test';

const serve = (response: Response) => vi.fn<FetchEsque>(async () => response);

test('lets each stage of a plugin replace what it receives', async () => {
  const onSuccess = vi.fn();
  const customFetchImpl = serve(Response.json({ original: true }));
  const plugin = definePlugin({
    id: 'test',
    name: 'Test',
    init: (options) => options && { ...options, baseUrl: replacedUrl },
    hooks: {
      onRequest: (context) => ({
        ...context,
        headers: new Headers({ [HttpHeader.RequestId]: '1' }),
      }),
      onResponse: () => Response.json({ replaced: true }),
      onSuccess,
    },
  });

  const { data } = await fetch('/items', {
    baseUrl,
    method: HttpMethod.Get,
    plugins: [plugin],
    customFetchImpl,
  });
  const [url, init] = customFetchImpl.mock.lastCall ?? [];

  expect(data).toEqual({ replaced: true });
  expect(String(url)).toBe(`${replacedUrl}/items`);
  expect(new Headers(init?.headers).get(HttpHeader.RequestId)).toBe('1');
  expect(onSuccess).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ data: { replaced: true } }),
  );
});

test('tells onError about a failure', async () => {
  const onError = vi.fn();
  const plugin = definePlugin({ id: 'test', name: 'Test', hooks: { onError } });

  await expect(
    fetch('/items', {
      baseUrl,
      method: HttpMethod.Get,
      plugins: [plugin],
      customFetchImpl: serve(new Response(null, { status: HttpStatus.InternalServerError })),
    }),
  ).rejects.toThrow();
  expect(onError).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      error: expect.objectContaining({ status: HttpStatus.InternalServerError }),
    }),
  );
});

const throwingHook = (failure: unknown) =>
  definePlugin({
    id: 'test',
    name: 'Test',
    hooks: {
      onRequest: () => {
        throw failure;
      },
    },
  });

const callWith = (plugin: ReturnType<typeof definePlugin>) =>
  fetch('/items', {
    baseUrl,
    method: HttpMethod.Get,
    plugins: [plugin],
    customFetchImpl: serve(Response.json(null)),
  });

test.for([
  { what: 'an ordinary error', failure: new Error('Broken hook.'), kind: AduceErrorKind.Unknown },
  {
    what: 'an abort',
    failure: new DOMException('Aborted', 'AbortError'),
    kind: AduceErrorKind.Aborted,
  },
])('reports a hook that throws $what as a PluginError of kind $kind', async ({ failure, kind }) => {
  const error = await callWith(throwingHook(failure)).catch((caught: unknown) => caught);

  expect(error).toBeInstanceOf(PluginError);
  expect(error).toMatchObject({ kind, cause: failure });
});
