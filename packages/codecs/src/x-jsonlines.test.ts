import { AduceError } from '@aduce/aduce';
import { expect, test } from 'vitest';

import { xJsonLinesArrayCodec, xJsonLinesCodec } from './x-jsonlines';

const context = { headers: new Headers() };

const chunked = (...chunks: string[]) =>
  new Response(
    new ReadableStream({
      start: (controller) => {
        for (const chunk of chunks) {
          controller.enqueue(new TextEncoder().encode(chunk));
        }

        controller.close();
      },
    }),
  );

const collect = async <T>(rows: AsyncIterable<T>) => {
  const collected: T[] = [];

  for await (const row of rows) {
    collected.push(row);
  }

  return collected;
};

async function* rows() {
  yield { a: 1 };
  yield { b: 2 };
}

test.for([
  { input: [{ a: 1 }, { b: 2 }], kind: 'an iterable' },
  { input: rows(), kind: 'an async iterable' },
])('serializes $kind one row per line', async ({ input }) => {
  const encoded = await xJsonLinesCodec.serialize(input, context);

  await expect(new Response(encoded).text()).resolves.toBe('{"a":1}\n{"b":2}\n');
});

test('serializes a single value as one line', async () => {
  expect(await xJsonLinesCodec.serialize({ a: 1 }, context)).toBe('{"a":1}\n');
});

test('decodes rows split across chunks, lazily or into an array', async () => {
  const chunks = ['{"a":1}\n{"b"', ':2}\n\n{"c":3}'];
  const expected = [{ a: 1 }, { b: 2 }, { c: 3 }];

  await expect(collect(await xJsonLinesCodec.deserialize(chunked(...chunks)))).resolves.toEqual(
    expected,
  );
  await expect(xJsonLinesArrayCodec.deserialize(chunked(...chunks))).resolves.toEqual(expected);
});

test('refuses a line that is not JSON', async () => {
  await expect(xJsonLinesArrayCodec.deserialize(chunked('{"a":1}\nnope\n'))).rejects.toThrowError(
    AduceError,
  );
});
