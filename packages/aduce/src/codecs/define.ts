import type { AnyCodecShape, InferCodecBody, InferCodecData } from '@/codecs/types';
import type { ERROR_SYMBOL } from '@/fetch/errors';
import type { Brand } from '@/utils/brand';

export type CodecBrand = 'aduce:codec/brand';

export type DefineCodecOptions = AnyCodecShape;

export type CodecDeserializeMustReturnItsSerializeBodyType = {
  readonly [ERROR_SYMBOL]: "A codec's deserialize return type must be assignable to its serialize body type.";
};

export type IsCodecSymmetric<TCodec> =
  InferCodecData<TCodec> extends InferCodecBody<TCodec> ? true : false;

export const defineCodec = <const TCodec extends DefineCodecOptions>(
  codec: TCodec,
): IsCodecSymmetric<TCodec> extends false
  ? CodecDeserializeMustReturnItsSerializeBodyType
  : Brand<CodecBrand, TCodec> =>
  codec as IsCodecSymmetric<TCodec> extends false
    ? CodecDeserializeMustReturnItsSerializeBodyType
    : Brand<CodecBrand, TCodec>;
