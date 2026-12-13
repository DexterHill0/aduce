import { expect, test } from 'vitest';

import { defineBinaryCodec, defineStreamCodec } from './binary';

const context = { headers: new Headers() };
const pdf = 'application/pdf';
const zip = 'application/zip';

test('a binary codec carries bytes as an ArrayBuffer', async () => {
  const codec = defineBinaryCodec('pdf', pdf);
  const encoded = await codec.serialize(new Uint8Array([1, 2, 3]).buffer, context);

  const decoded = await codec.deserialize(new Response(encoded));

  expect(new Uint8Array(decoded)).toEqual(new Uint8Array([1, 2, 3]));
});

test('a stream codec streams each chunk of an async iterable', async () => {
  const codec = defineStreamCodec('zip', zip);

  async function* chunks() {
    yield new Uint8Array([1, 2]);
    yield new Uint8Array([3]);
  }

  const response = new Response(await codec.serialize(chunks(), context));

  expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
});

test('cancelling a streamed body closes its source', async () => {
  const codec = defineStreamCodec('zip', zip);
  let closed = false;

  async function* chunks() {
    try {
      yield new Uint8Array([1]);
      yield new Uint8Array([2]);
    } finally {
      closed = true;
    }
  }

  const stream = (await codec.serialize(chunks(), context)) as ReadableStream<Uint8Array>;
  const reader = stream.getReader();

  await reader.read();
  await reader.cancel();

  expect(closed).toBe(true);
});
