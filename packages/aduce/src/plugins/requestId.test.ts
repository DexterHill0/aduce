import { expect, test, vi } from 'vitest';

import {
  createRequestId,
  type FetchEsque,
  fetch,
  generateRequestId,
  HttpHeader,
  HttpMethod,
} from '../index';

const baseUrl = 'https://api.test';

const sendWith = async (headers?: Record<string, string>) => {
  const customFetchImpl = vi.fn<FetchEsque>(async () => Response.json({}));

  await fetch('/items', {
    baseUrl,
    method: HttpMethod.Get,
    plugins: [createRequestId],
    customFetchImpl,
    ...(headers ? { headers } : {}),
  });

  const [input, init] = customFetchImpl.mock.lastCall ?? [];

  return new Request(input as string, init).headers.get(HttpHeader.RequestId);
};

test('puts a fresh id on a call that has none', async () => {
  expect(await sendWith()).toMatch(/^[0-9a-hjkmnp-tv-z]{6}$/);
});

test("keeps a call's own id", async () => {
  expect(await sendWith({ [HttpHeader.RequestId]: 'given-aaa' })).toBe('given-aaa');
});

test('generates a different id each time, from the unambiguous alphabet', () => {
  const ids = Array.from({ length: 100 }, generateRequestId);

  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.every((id) => /^[0-9a-hjkmnp-tv-z]{6}$/.test(id))).toBe(true);
});
