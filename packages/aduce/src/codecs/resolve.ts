import type { DefaultCodecs } from '@/codecs/builtin/defaults';
import type { MimeMatcher, MimePattern, MimeTypeWildcard } from '@/codecs/mime';
import type { AnyCodec, InferCodecBody } from '@/codecs/types';
import type { CompileError } from '@/fetch/errors';
import type { ReverseTuple, WidenInterfaces } from '@/utils/types';

export type NoMatchingCodecFoundForMime<TMimeType extends string> =
  CompileError<`No codec declares the mime type "${TMimeType}". Add one to the \`codecs\` option, or change \`consumes\`.`>;
export type BodySchemaIsIncompatibleWithCodec<TMimeType extends string> =
  CompileError<`The body schema's input type cannot be encoded as "${TMimeType}". Either change \`consumes\` to a codec that accepts it, or narrow the schema.`>;

// Splits a string mime into a pattern so it can be easily compared against a pattern matcher.
type ParseMime<TMimeType extends string> = TMimeType extends `${infer TType}/${infer TSubtype}`
  ? { readonly type: TType; readonly subtype: TSubtype }
  : never;

// An exact match must always be only a string. Distributive over `TMatchers` so
// only the string values are returned.
type ExactMatchers<TMatchers> = TMatchers extends string ? TMatchers : never;
// A pattern match cannot be a string.
type PatternMatchers<TMatchers> = TMatchers extends string ? never : TMatchers;

type SubtypeMatches<TMatcher, TSubtype extends string> = TMatcher extends string
  ? // If the subtype matcher is a plain string, try comparing them directly.
    TSubtype extends TMatcher
    ? true
    : false
  : // Otherwise, check if the matcher contains a suffix.
    TMatcher extends { readonly suffix: string }
    ? // If so, see if the subtype matches with the suffix.
      TSubtype extends `${string}+${TMatcher['suffix']}`
      ? true
      : false
    : // If the suffix was left undefined it means `wildcard` is true so, return true.
      true;

// TParsed came from `ParseMime`, `TPattern` is a union of pattern matches, so this is
// distributive over the union. This returns `never` instead of `false`, as `true | never`
// collapses to just `true`, so it ingores any failed matches. `true | false` collapses
// to `boolean`, which would make the result undeterminable.
type PatternMatches<TPattern, TParsed> = TPattern extends MimePattern
  ? TParsed extends { readonly type: string; readonly subtype: string }
    ? (
        TPattern['type'] extends MimeTypeWildcard
          ? // If the mime type's type is a wildcard, it will always match,
            true
          : // Otherwise, the type of the mime and the matcher must both be equal.
            TParsed['type'] extends TPattern['type']
            ? true
            : false
      ) extends true
      ? // This is short-circuiting, so this won't run unless the type matches.
        SubtypeMatches<TPattern['subtype'], TParsed['subtype']> extends true
        ? true
        : never
      : never
    : never
  : never;

type MatchesWildcard<TCodec, TMimeType extends string> = TCodec extends {
  readonly mimeTypes: readonly MimeMatcher[];
}
  ? [PatternMatches<PatternMatchers<TCodec['mimeTypes'][number]>, ParseMime<TMimeType>>] extends [
      // If the union collapsed to `never`, that means all matches failed.
      never,
    ]
    ? false
    : true
  : false;

// Checks a mime type against exact string matches only.
type MatchesExactly<TCodec, TMimeType extends string> = TCodec extends {
  readonly mimeTypes: readonly MimeMatcher[];
}
  ? // Distributive over the union returned from `ExactMatchers`. If `TMimeType` is equal to any literal
    // in that union, this will return `true`.
    TMimeType extends ExactMatchers<TCodec['mimeTypes'][number]>
    ? true
    : false
  : false;

// Finds a matching codec for a mime type, testing against either exact or pattern matches.
type FindCodecByTier<
  TCodecs extends readonly unknown[],
  TMimeType extends string,
  TTier extends 'exact' | 'pattern',
> =
  // Extract the first codec, and recurse over the rest until either there's a match, or none match
  // so `never` is returned.
  TCodecs extends readonly [infer THead, ...infer TRest extends readonly unknown[]]
    ? (
        TTier extends 'exact' ? MatchesExactly<THead, TMimeType> : MatchesWildcard<THead, TMimeType>
      ) extends true
      ? THead
      : FindCodecByTier<TRest, TMimeType, TTier>
    : never;

export type InstalledCodecs<TCodecs extends readonly AnyCodec[]> = readonly [
  ...DefaultCodecs,
  ...TCodecs,
];

// These are duplicated so some of the generics can be "cached" privately.
// That is, we can use an extra generic to resolve a value only once, rather
// than duplicating it in the expression. But rather than add the generics
// on the exported type, a second non-exported type is used.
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
