import type { CodecBrand } from '@/codecs/define';
import type { MimeMatcher } from '@/codecs/mime';
import type { Brand } from '@/utils/brand';

export type CodecSerializeContext = {
  readonly headers: Headers;
};

export type CodecSource = Request | Response;

/**
 * This is the shared shape of a codec, so this doesn't enforce any rules such as symmetry.
 */
export type CodecShape<
  TBody = unknown,
  TData = TBody,
  TMimeTypes extends readonly MimeMatcher[] = readonly MimeMatcher[],
> = {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly mimeTypes: TMimeTypes;
  readonly serialize: (body: TBody, context: CodecSerializeContext) => BodyInit | Promise<BodyInit>;
  readonly deserialize: (source: CodecSource) => TData | Promise<TData>;
};

/**
 * A codec created using `defineCodec`. It must be symmetric,
 *
 * Symmetry, in this case, refers to the requirement that the output of `deserialize` (TData), mut
 * be assignable to the input of `serialize` (TBody), hence the TData extends TBody bound. This
 * ensures data encoded by a codec in the request can be decoded into the same data by the handler
 * of the request.
 */
export type Codec<
  TBody = unknown,
  TData extends TBody = TBody,
  TMimeTypes extends readonly MimeMatcher[] = readonly MimeMatcher[],
> = Brand<CodecBrand, CodecShape<TBody, TData, TMimeTypes>>;

/**
 * The shape used wherever a codec is handled opaquely.
 *
 * Uses `CodecShape` as `never` and `unknown` are not symmetric.
 */
export type AnyCodecShape = CodecShape<never, unknown>;

export type AnyCodec = Brand<CodecBrand, AnyCodecShape>;

export type InferCodecSerialize<TCodec> = TCodec extends {
  serialize: (body: infer TBody, ...rest: never[]) => unknown;
}
  ? TBody
  : unknown;

export type InferCodecDeserialize<TCodec> = TCodec extends {
  deserialize: (...args: never[]) => infer TData | Promise<infer TData>;
}
  ? TData
  : unknown;
