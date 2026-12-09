import type { HasWidenedMatcher, MimeMatcher, MimeMatchersMustBeLiteral } from './mime';
import type { Codec, CodecShape } from './types';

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
  codec: CodecShape<TBody, TData, TMimeTypes>,
): // The widening check is on the return rather than on `codec` so that a factory passing its
// own type parameter still compiles.
HasWidenedMatcher<TMimeTypes> extends true
  ? MimeMatchersMustBeLiteral
  : Codec<TBody, TData, TMimeTypes> =>
  codec as HasWidenedMatcher<TMimeTypes> extends true
    ? MimeMatchersMustBeLiteral
    : Codec<TBody, TData, TMimeTypes>;
