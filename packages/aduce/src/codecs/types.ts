import type { CodecBrand } from '@/codecs/define';
import type { ResponseContext } from '@/fetch/context';
import type { Brand } from '@/utils/brand';

export type CodecSerializeContext = {
  readonly headers: Headers;
};

export type CodecShape<
  TBody = unknown,
  TData extends TBody = TBody,
  TMimeTypes extends readonly string[] = readonly string[],
> = {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly mimeTypes: TMimeTypes;
  readonly serialize: (body: TBody, context: CodecSerializeContext) => BodyInit | Promise<BodyInit>;
  readonly deserialize: (response: Response, context: ResponseContext) => TData | Promise<TData>;
};

export type Codec<
  TBody = unknown,
  TData extends TBody = TBody,
  TMimeTypes extends readonly string[] = readonly string[],
> = Brand<CodecBrand, CodecShape<TBody, TData, TMimeTypes>>;

/**
 * The loose shape used wherever a codec is handled opaquely. It cannot be expressed as
 * `Codec<never, unknown>`, because the `TData extends TBody` constraint would force TData to
 * `never` too, and a deserialize returning `never` rejects every real codec (return types are
 * covariant). Only `body` is widened to `never` here: parameter contravariance then accepts any
 * concrete body type, while `response` and `context` keep useful contextual types for authors.
 */
export type AnyCodecShape = {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly mimeTypes: readonly string[];
  readonly serialize: (body: never, context: CodecSerializeContext) => BodyInit | Promise<BodyInit>;
  readonly deserialize: (response: Response, context: ResponseContext) => unknown;
};

export type AnyCodec = Brand<CodecBrand, AnyCodecShape>;

export type InferCodecBody<TCodec> = TCodec extends {
  serialize: (body: infer TBody, ...rest: never[]) => unknown;
}
  ? TBody
  : unknown;

export type InferCodecData<TCodec> = TCodec extends {
  deserialize: (...args: never[]) => infer TData | Promise<infer TData>;
}
  ? TData
  : unknown;
