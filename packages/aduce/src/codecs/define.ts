import type { LiteralMimeMatchers, MimeMatcher } from '@/codecs/mime';
import type { Codec, CodecShape } from '@/codecs/types';

export type CodecBrand = 'aduce:codec/brand';

/**
 * Defines a codec for a mime type. This function validates the codec options to ensure the literals
 * haven't been widened, and the serialize and deserialize functions are symmetric.
 */
export const defineCodec = <
  TBody,
  TData extends TBody,
  const TMimeTypes extends readonly MimeMatcher[],
>(
  codec: CodecShape<TBody, TData, TMimeTypes> & {
    readonly mimeTypes: LiteralMimeMatchers<TMimeTypes>;
  },
): Codec<TBody, TData, TMimeTypes> => codec as Codec<TBody, TData, TMimeTypes>;
