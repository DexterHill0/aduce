import type { DefaultCodecs } from '@/codecs/builtin/defaults';
import type { AnyCodec, InferCodecBody } from '@/codecs/types';
import type { ERROR_SYMBOL } from '@/fetch/errors';
import type { ReverseTuple, WidenInterfaces } from '@/utils/types';

export type NoMatchingCodecFoundForMime<TMimeType extends string> = {
  readonly [ERROR_SYMBOL]: `No codec declares the mime type "${TMimeType}". Add one to the \`codecs\` option, or change \`contentType\`.`;
};

type WildcardMimes<TMimeTypes extends string> = TMimeTypes extends `${string}*${string}`
  ? TMimeTypes
  : never;

type ExactMimes<TMimeTypes extends string> = [WildcardMimes<TMimeTypes>] extends [never]
  ? TMimeTypes
  : never;

type MatchesExactly<TCodec, TMimeType extends string> = TCodec extends {
  readonly mimeTypes: readonly string[];
}
  ? string extends TCodec['mimeTypes'][number]
    ? false
    : TMimeType extends ExactMimes<TCodec['mimeTypes'][number]>
      ? true
      : false
  : false;

type MatchesWildcard<TCodec, TMimeType extends string> = TCodec extends {
  readonly mimeTypes: readonly string[];
}
  ? string extends TCodec['mimeTypes'][number]
    ? false
    : (
          WildcardMimes<TCodec['mimeTypes'][number]> extends infer TPattern
            ? TPattern extends `${infer TPrefix}*${infer TSuffix}`
              ? TMimeType extends `${TPrefix}${string}${TSuffix}`
                ? true
                : never
              : never
            : never
        ) extends never
      ? false
      : true
  : false;

type FindCodecByTier<
  TCodecs extends readonly unknown[],
  TMimeType extends string,
  TTier extends 'exact' | 'pattern',
> = TCodecs extends readonly [infer THead, ...infer TRest extends readonly unknown[]]
  ? (
      TTier extends 'exact' ? MatchesExactly<THead, TMimeType> : MatchesWildcard<THead, TMimeType>
    ) extends true
    ? THead
    : FindCodecByTier<TRest, TMimeType, TTier>
  : never;

type FindCodecByMimeInner<
  TCodecs extends readonly unknown[],
  TMimeType extends string,
  TReversed extends readonly unknown[] = ReverseTuple<TCodecs>,
  TExact = FindCodecByTier<TReversed, TMimeType, 'exact'>,
> = [TExact] extends [never] ? FindCodecByTier<TReversed, TMimeType, 'pattern'> : TExact;

export type FindCodecByMime<
  TCodecs extends readonly unknown[],
  TMimeType extends string,
> = FindCodecByMimeInner<TCodecs, TMimeType>;

export type InstalledCodecs<TCodecs extends readonly AnyCodec[]> = readonly [
  ...DefaultCodecs,
  ...TCodecs,
];

type InferRequestBodyInner<
  TCodecs extends readonly AnyCodec[],
  TMimeType extends string,
  TResolved = FindCodecByMime<InstalledCodecs<TCodecs>, TMimeType>,
> = [TResolved] extends [never]
  ? NoMatchingCodecFoundForMime<TMimeType>
  : InferCodecBody<TResolved>;

export type InferRequestBody<
  TCodecs extends readonly AnyCodec[],
  TMimeType extends string,
> = InferRequestBodyInner<TCodecs, TMimeType>;

export type BodySchemaIsIncompatibleWithCodec<TMimeType extends string> = {
  readonly [ERROR_SYMBOL]: `The body schema's input type cannot be encoded as "${TMimeType}". Either change \`contentType\` to a codec that accepts it, or narrow the schema.`;
};

type InferBodyFromSchemaInner<
  TInput,
  TCodecs extends readonly AnyCodec[],
  TMimeType extends string,
  TResolved = FindCodecByMime<InstalledCodecs<TCodecs>, TMimeType>,
> = [TResolved] extends [never]
  ? NoMatchingCodecFoundForMime<TMimeType>
  : [WidenInterfaces<TInput>] extends [InferCodecBody<TResolved>]
    ? TInput
    : BodySchemaIsIncompatibleWithCodec<TMimeType>;

export type InferBodyFromSchema<
  TInput,
  TCodecs extends readonly AnyCodec[],
  TMimeType extends string,
> = InferBodyFromSchemaInner<TInput, TCodecs, TMimeType>;
