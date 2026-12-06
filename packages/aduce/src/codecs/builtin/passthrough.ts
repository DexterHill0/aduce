import { defineCodec } from '../define';

/**
 * Passes through a body without reading it, so it's never loaded into memory.
 *
 * Only applicable when `passthrough` is enabled on `RequestOptions`.
 */
export const passthroughCodec = defineCodec({
  id: 'aduce:core/passthrough-codec',
  name: 'Passthrough codec',
  description: 'Aduce built-in codec that passes through bodies without reading them.',
  // Does not match any mime types so even if a user passes this codec on purpose,
  // it will never do anything.
  mimeTypes: [],
  // biome-ignore lint/style/noNonNullAssertion: `null` is required so the symmetry check of codecs passes, as `source.body` can return `null`. A `null` body is never serialized, though.
  serialize: (body: BodyInit | null) => body!,
  deserialize: (source) => source.body,
});
