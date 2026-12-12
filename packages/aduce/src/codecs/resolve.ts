import type { CompileError } from '../utils/compile-error';
import type { ReverseTuple, WidenInterfaces } from '../utils/types';
import type { DefaultCodecs } from './builtin/defaults';
import type {
  IsWidenedMime,
  MimeMatcher,
  MimePattern,
  MimeTypesMustBeLiteral,
  MimeTypeWildcard,
} from './mime';
import type { AnyCodec, InferCodecDeserialize, InferCodecSerialize } from './types';

export type NoMatchingCodecFoundForMime<TMimeType extends string> =
  CompileError<`No codec declares the mime type "${TMimeType}". Add one to the \`codecs\` option, or change \`consumes\`.`>;
export type ProducesHasMimeWithNoCodec<TMimeTypes extends string> =
  CompileError<`\`produces\` lists "${TMimeTypes}", which no codec declares, so the route cannot answer with it. Add a codec for it to the \`codecs\` option, or drop it from \`produces\`.`>;
export type ConsumesHasMimeWithNoCodec<TMimeType extends string> =
  CompileError<`\`consumes\` is "${TMimeType}", which no codec declares, so the route cannot read a body sent as it. Add a codec for it to the \`codecs\` option, or change \`consumes\`.`>;
export type BodySchemaIsIncompatibleWithCodec<TMimeType extends string> =
  CompileError<`The body schema's input type cannot be encoded as "${TMimeType}". Either change \`consumes\` to a codec that accepts it, or narrow the schema.`>;
export type ResponseSchemaIsIncompatibleWithCodec<TMimeTypes extends string> =
  CompileError<`The response schema's input type is not compatible with the codec for "${TMimeTypes}". Either change \`produces\`, supply a codec for it, or narrow the schema.`>;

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
        TTier extends 'exact'
          ? MatchesExactly<THead, TMimeType>
          : MatchesWildcard<THead, TMimeType>
      ) extends true
      ? THead
      : FindCodecByTier<TRest, TMimeType, TTier>
    : never;

type InstalledCodecs<TCodecs extends readonly AnyCodec[]> = readonly [...DefaultCodecs, ...TCodecs];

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

type FindCodecByMime<
  TCodecs extends readonly unknown[],
  TMimeType extends string,
> = FindCodecByMimeInner<TCodecs, TMimeType>;

/**
 * Which side of a codec data is passed to. A side that sends reaches `serialize`, and a side that
 * receives takes what `deserialize` returns.
 */
export type CodecRoles = 'serialize' | 'deserialize';

type CodecTypeFor<TCodec, TRole extends CodecRoles> = TRole extends 'serialize'
  ? InferCodecSerialize<TCodec>
  : InferCodecDeserialize<TCodec>;

type InferBodyChecked<
  TCodecs extends readonly AnyCodec[],
  TMimeType extends string,
  TRole extends CodecRoles,
  TResolved = FindCodecByMime<InstalledCodecs<TCodecs>, TMimeType>,
> = [TResolved] extends [never]
  ? NoMatchingCodecFoundForMime<TMimeType>
  : CodecTypeFor<TResolved, TRole>;

/**
 * Return a compile error if a mime type of `consumes` or `produces` was widened.
 *
 * Checked here because this is shared between all sides, so it removes the need
 * for duplicate checks.
 */
type InferBodyInner<
  TCodecs extends readonly AnyCodec[],
  TMimeType extends string,
  TRole extends CodecRoles,
> =
  IsWidenedMime<TMimeType> extends true
    ? MimeTypesMustBeLiteral
    : InferBodyChecked<TCodecs, TMimeType, TRole>;

export type InferCodecBody<
  TCodecs extends readonly AnyCodec[],
  TMimeType extends string,
> = InferBodyInner<TCodecs, TMimeType, 'serialize'>;

/**
 * The response body carried by one mime type.
 *
 * `'serialize'` is what a handler must return, as that side writes the response, and
 * `'deserialize'` what a caller receives, as that side reads it.
 */
export type InferCodecResponse<
  TCodecs extends readonly AnyCodec[],
  TMimeType extends string,
  TRole extends CodecRoles,
> = InferBodyInner<TCodecs, TMimeType, TRole>;

/**
 * The mime types whose codec cannot carry `TSchemaInput`, or `never` when all of them can.
 *
 * `TMimeTypes` may be a union, as `produces` is a list, so each codec has to be able to carry
 * the shape on its own, so one failure is enough to error.
 *
 * Always pass the schema's _input_. A schema validates what arrives, so its input is the shape
 * of the data on the network and its output only exists after validation. The role chooses whether
 * the encode or decode of the codec gets the data on the network.
 */
export type MimesIncompatibleWithSchema<
  TSchemaInput,
  TCodecs extends readonly AnyCodec[],
  TMimeTypes extends string,
  TRole extends CodecRoles,
  // `null` and `undefined` are an empty body, which is written and read without a codec, so they
  // are ignored. If they weren't ignored, every codec would report being unable to handle the data.
  TInput = NonNullable<TSchemaInput>,
> = [unknown] extends [TSchemaInput]
  ? // Checks against `TSchemaInput` rather than `TInput` as `NonNullable` turns `unknown` into `{}`
    // which would have a codec report the wrong output type.
    // If the schema input is `unknown`, the output of any codec will be assignable to it, so there
    // is no error.
    never
  : [string] extends [TMimeTypes]
    ? // If a mime was widened to a string, return a never as it won't properly match any codecs.
      // Returning an error here would fail every payload rather than only the broken ones.
      never
    : TMimeTypes extends string
      ? [WidenInterfaces<TInput>] extends [
          CodecTypeFor<FindCodecByMime<InstalledCodecs<TCodecs>, TMimeTypes>, TRole>,
        ]
        ? never
        : TMimeTypes
      : never;

type InferBodyFromSchemaInner<
  TInput,
  TCodecs extends readonly AnyCodec[],
  TMimeType extends string,
  TResolved = FindCodecByMime<InstalledCodecs<TCodecs>, TMimeType>,
> = [TResolved] extends [never]
  ? NoMatchingCodecFoundForMime<TMimeType>
  : [WidenInterfaces<TInput>] extends [InferCodecSerialize<TResolved>]
    ? TInput
    : BodySchemaIsIncompatibleWithCodec<TMimeType>;

export type InferSchemaBody<
  TInput,
  TCodecs extends readonly AnyCodec[],
  TMimeType extends string,
> = InferBodyFromSchemaInner<TInput, TCodecs, TMimeType>;

/**
 * The mimes in `TMimeTypes` that resolve no codec, or `never` when every one of them does.
 *
 * `defineRoute` is the only place this check can't happen, as the available codecs are
 * unknown at that time. However, it's instead checked on the route handler for that route.
 */
export type MimesWithoutCodec<
  TCodecs extends readonly AnyCodec[],
  TMimeTypes extends string,
> = TMimeTypes extends string
  ? // A widened mime resolves every codec rather than none, so it is not reported here. The literal
    // check in `InferResponse` catches that instead.
    IsWidenedMime<TMimeTypes> extends true
    ? never
    : [FindCodecByMime<InstalledCodecs<TCodecs>, TMimeTypes>] extends [never]
      ? TMimeTypes
      : never
  : never;
