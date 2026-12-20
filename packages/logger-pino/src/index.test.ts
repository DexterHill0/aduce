import {
  AduceErrorKind,
  createClient,
  defineRoute,
  type FetchEsque,
  fetch,
  HttpHeader,
  HttpMethod,
  type HttpMethods,
  HttpStatus,
} from '@aduce/aduce';
import { pino } from 'pino';
import { expect, test } from 'vitest';

import { type PinoLoggerOptions, pinoLogger } from './index';

const redacted = '[redacted]';
const { error: errorLevel } = pino.levels.values;

const logged = async (
  options: Omit<PinoLoggerOptions, 'logger'>,
  response: Response,
  request: { method?: HttpMethods; body?: string; headers?: Record<string, string> } = {},
) => {
  const lines: Record<string, unknown>[] = [];
  const logger = pino(
    { base: null, timestamp: false },
    { write: (line) => lines.push(JSON.parse(line)) },
  );
  let sent: Request | undefined;
  const customFetchImpl: FetchEsque = async (input, init) => {
    sent = new Request(input, init);

    return response;
  };

  await fetch('/items', {
    baseUrl: 'https://api.test',
    method: request.method ?? HttpMethod.Get,
    plugins: [pinoLogger({ logger, ...options })],
    customFetchImpl,
    ...(request.body ? { body: request.body } : {}),
    ...(request.headers ? { headers: request.headers } : {}),
  }).catch(() => undefined);

  return { lines, sent };
};

test('logs a request and its response under the id on the call, redacting secrets', async () => {
  const requestId = 'abc';
  const { lines } = await logged(
    { requestIdHeader: HttpHeader.RequestId, showHeaders: { request: true } },
    Response.json({}),
    {
      headers: {
        [HttpHeader.RequestId]: requestId,
        [HttpHeader.Authorization]: 'Bearer secret',
        [HttpHeader.CacheControl]: 'no-store',
      },
    },
  );

  expect(lines).toMatchObject([
    {
      event: 'aduce.request',
      requestId,
      headers: { [HttpHeader.Authorization]: redacted, [HttpHeader.CacheControl]: 'no-store' },
    },
    { event: 'aduce.response', requestId, status: HttpStatus.Ok },
  ]);
});

test('leaves the id off a call that carries none, rather than minting or standing one in', async () => {
  const { lines, sent } = await logged(
    { requestIdHeader: HttpHeader.RequestId },
    Response.json({}),
  );

  expect(sent?.headers.get(HttpHeader.RequestId)).toBeNull();
  expect(lines).toHaveLength(2);
  expect(lines.every((line) => !('requestId' in line))).toBe(true);
});

test('logs a failed call as an error', async () => {
  const { lines } = await logged(
    {},
    new Response(null, { status: HttpStatus.InternalServerError }),
  );

  expect(lines[1]).toMatchObject({
    event: 'aduce.error',
    level: errorLevel,
    err: { kind: AduceErrorKind.Http },
  });
});

test('logs nothing when disabled', async () => {
  const { lines } = await logged({ enabled: () => false }, Response.json({}));

  expect(lines).toEqual([]);
});

test('truncates a body preview', async () => {
  const { lines } = await logged(
    { showBody: { request: true }, maxPreviewLength: 4 },
    Response.json({}),
    { method: HttpMethod.Post, body: 'abcdefgh' },
  );

  expect(lines[0]).toMatchObject({ body: '"abc...' });
});

test.for([-1, 1.5])('refuses a preview length of %s', (maxPreviewLength) => {
  expect(() => pinoLogger({ logger: pino(), maxPreviewLength })).toThrowError(RangeError);
});

test('names the route and the call on every line of a client call', async () => {
  const lines: Record<string, unknown>[] = [];
  const logger = pino(
    { base: null, timestamp: false },
    { write: (line) => lines.push(JSON.parse(line)) },
  );
  const client = createClient(
    {
      baseUrl: 'https://api.test',
      plugins: [pinoLogger({ logger })],
      customFetchImpl: async () => Response.json({}),
    },
    { getItem: defineRoute({ method: HttpMethod.Get, path: '/items' }) },
  );

  await client.getItem({ label: 'item panel' });

  expect(lines).toHaveLength(2);
  expect(lines[0]).toMatchObject({ route: 'getItem', label: 'item panel', runtime: 'server' });
  expect(lines[1]).toMatchObject({ route: 'getItem', label: 'item panel', runtime: 'server' });
});

test('leaves the route and label off a direct fetch', async () => {
  const { lines } = await logged({}, Response.json({}));

  expect(lines[0]).toMatchObject({ runtime: 'server' });
  expect(lines[0]).not.toHaveProperty('route');
  expect(lines[0]).not.toHaveProperty('label');
});
