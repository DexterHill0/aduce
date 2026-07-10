import { defineCodec } from '@/codecs/define';
import { ContentType } from '@/constants';

export const blobCodec = defineCodec({
  id: 'aduce:core/blob-codec',
  name: 'Blob codec',
  description: 'Aduce built-in codec for opaque binary data.',
  mimeTypes: [ContentType.OctetStream],
  serialize: (body: Blob | ArrayBuffer | ArrayBufferView | ReadableStream<Uint8Array>) =>
    body as BodyInit,
  deserialize: (response) => response.blob(),
});
