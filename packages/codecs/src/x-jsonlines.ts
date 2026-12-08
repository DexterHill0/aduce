/* eslint-disable no-restricted-syntax */
/* generators cant be arrow functions */

import type { JsonValue } from '@aduce/aduce';
import { AduceError, AduceErrorKind, defineCodec } from '@aduce/aduce';

const JSON_LINES_MIME_TYPE = 'application/x-jsonlines';
const LINE_SEPARATOR = '\n';

const toLine = (value: JsonValue): string => `${JSON.stringify(value)}${LINE_SEPARATOR}`;

const isAsyncIterable = (value: unknown): value is AsyncIterable<JsonValue> =>
  typeof value === 'object' && value !== null && Symbol.asyncIterator in value;

const isIterable = (value: unknown): value is Iterable<JsonValue> =>
  typeof value === 'object' && value !== null && Symbol.iterator in value;

const emptyTextStream = (): ReadableStream<string> =>
  new ReadableStream({
    start: (controller) => {
      controller.close();
    },
  });

const streamLines = (source: AsyncIterable<JsonValue>): ReadableStream<Uint8Array> => {
  const iterator = source[Symbol.asyncIterator]();

  return new ReadableStream<string>({
    pull: async (controller) => {
      const { value, done } = await iterator.next();

      if (done === true) {
        controller.close();

        return;
      }

      controller.enqueue(toLine(value));
    },
    cancel: async () => {
      await iterator.return?.();
    },
  }).pipeThrough(new TextEncoderStream());
};

function* parseLine(line: string): Generator<JsonValue> {
  if (!line.trim()) {
    return;
  }

  try {
    yield JSON.parse(line) as JsonValue;
  } catch (cause) {
    throw new AduceError('Invalid JSON line', {
      kind: AduceErrorKind.Validation,
      details: line,
      cause,
    });
  }
}

async function* readLines(stream: ReadableStream<string>): AsyncGenerator<JsonValue> {
  let buffer = '';

  for await (const chunk of stream) {
    buffer += chunk;

    const lines = buffer.split(LINE_SEPARATOR);

    buffer = lines.pop() ?? '';

    for (const line of lines) {
      yield* parseLine(line);
    }
  }

  // a final line that arrived without a trailing separator
  yield* parseLine(buffer);
}

/* eslint-enable no-restricted-syntax */

const toTextStream = (source: Request | Response): ReadableStream<string> =>
  source.body ? source.body.pipeThrough(new TextDecoderStream()) : emptyTextStream();

/**
 * Decodes `application/x-jsonlines` lazily, into a stream. Each row is deserialized
 * only as required.
 *
 * For a non-lazy version, use `{@link xJsonLinesArrayCodec}`.
 */
export const xJsonLinesCodec = defineCodec({
  id: 'aduce:codec/x-jsonlines',
  name: 'JSON Lines codec',
  description: 'Codec for handling `application/x-jsonlines` content',
  mimeTypes: [JSON_LINES_MIME_TYPE],

  /* eslint-disable-next-line sonarjs/function-return-type */
  serialize: (body: Iterable<JsonValue> | AsyncIterable<JsonValue> | JsonValue) => {
    if (isAsyncIterable(body)) {
      return streamLines(body);
    }

    if (isIterable(body)) {
      return Array.from(body, toLine).join('');
    }

    return toLine(body);
  },
  deserialize: (source) => readLines(toTextStream(source)),
});

/**
 * Decodes `application/x-jsonlines` into an array, non-lazily. Every row is deserialized
 * into an array before being returned.
 *
 * For a lazy version, use `{@link xJsonLinesCodec}`.
 */
export const xJsonLinesArrayCodec = defineCodec({
  ...xJsonLinesCodec,
  id: 'aduce:codec/x-jsonlines-array',
  name: 'JSON Lines array codec',
  description: 'Codec for `application/x-jsonlines` content, decoded into an array.',
  mimeTypes: [JSON_LINES_MIME_TYPE],
  deserialize: async (source) => {
    const records: JsonValue[] = [];

    for await (const record of readLines(toTextStream(source))) {
      records.push(record);
    }

    return records;
  },
});
