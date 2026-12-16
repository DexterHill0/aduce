import {
  AduceErrorKind,
  ContentType,
  type FetchEsque,
  fetch,
  HttpHeader,
  HttpMethod,
  PluginError,
} from '@aduce/aduce';
import { expect, test } from 'vitest';

import { isTimeoutError, TimeoutCover, type TimeoutCovers, timeout } from './timeout';

const afterDelay = (milliseconds: number, signal: AbortSignal | null | undefined) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, milliseconds);

    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });

const slowHead =
  (milliseconds: number): FetchEsque =>
  async (_, init) => {
    await afterDelay(milliseconds, init?.signal);

    return Response.json({ ok: true });
  };

const slowBody =
  (milliseconds: number): FetchEsque =>
  async (_, init) =>
    new Response(
      new ReadableStream({
        start: async (controller) => {
          try {
            await afterDelay(milliseconds, init?.signal);
            controller.enqueue(new TextEncoder().encode('{"ok":true}'));
            controller.close();
          } catch (reason) {
            controller.error(reason);
          }
        },
      }),
      { headers: { [HttpHeader.ContentType]: ContentType.Json } },
    );

const call = (customFetchImpl: FetchEsque, covers?: TimeoutCovers) =>
  fetch('/items', {
    baseUrl: 'https://api.test',
    method: HttpMethod.Get,
    plugins: [timeout({ milliseconds: 20, ...(covers ? { covers } : {}) })],
    customFetchImpl,
  });

test('aborts a call whose response head is late', async () => {
  const error = await call(slowHead(200)).catch((caught: unknown) => caught);

  expect(error).toMatchObject({ kind: AduceErrorKind.Aborted });
  expect(isTimeoutError(error)).toBe(true);
});

test('lets a slow body finish once the head has arrived', async () => {
  await expect(call(slowBody(60))).resolves.toMatchObject({ data: { ok: true } });
});

test('aborts a slow body when the deadline covers the whole call', async () => {
  await expect(call(slowBody(60), TimeoutCover.WholeCall)).rejects.toMatchObject({
    cause: { name: 'TimeoutError' },
  });
});

test('reports a body aborted by the whole-call deadline as a timeout', async () => {
  const error = await call(slowBody(60), TimeoutCover.WholeCall).catch((caught: unknown) => caught);

  // Caught inside the codec, so the class says where and the kind still says what.
  expect(error).toBeInstanceOf(PluginError);
  expect(error).toMatchObject({ kind: AduceErrorKind.Aborted });
  expect(isTimeoutError(error)).toBe(true);
});

test.for([0, -1, Number.NaN, Number.POSITIVE_INFINITY])(
  'refuses a deadline of %s',
  (milliseconds) => {
    expect(() => timeout({ milliseconds })).toThrowError(RangeError);
  },
);
