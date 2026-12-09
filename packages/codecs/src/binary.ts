import { defineCodec } from '@aduce/aduce';

/**
 * Defines a codec that carries a body as bytes. Different to the `blob` codec as this consumes
 * and produces an `ArrayBuffer`.
 */
export const defineBinaryCodec = <const TMimeType extends string>(
  id: string,
  mimeType: TMimeType,
) =>
  defineCodec({
    id,
    name: `${mimeType} binary codec`,
    description: `Carries \`${mimeType}\` through as bytes.`,
    mimeTypes: [mimeType],
    serialize: (body: ArrayBuffer) => body as BodyInit,
    deserialize: (source): Promise<ArrayBuffer> => source.arrayBuffer(),
  });

/**
 * Wraps an iterator as a stream.
 *
 * `ReadableStream.from` is not currently widely available. This can be removed
 * when it is.
 */
const toStream = (chunks: AsyncIterable<Uint8Array>): ReadableStream<Uint8Array> => {
  const iterator = chunks[Symbol.asyncIterator]();

  return new ReadableStream<Uint8Array>({
    pull: async (controller) => {
      const { value, done } = await iterator.next();

      if (done === true) {
        controller.close();

        return;
      }

      controller.enqueue(value);
    },
    cancel: async () => {
      await iterator.return?.();
    },
  });
};

/**
 * Defines a codec that streams a body as bytes from any mime type.
 */
export const defineStreamCodec = <const TMimeType extends string>(
  id: string,
  mimeType: TMimeType,
) =>
  defineCodec({
    id,
    name: `${mimeType} stream codec`,
    description: `Streams \`${mimeType}\` through without buffering it.`,
    mimeTypes: [mimeType],
    serialize: (body: AsyncIterable<Uint8Array>) => toStream(body) as BodyInit,
    deserialize: (source) => source.body as ReadableStream<Uint8Array>,
  });
