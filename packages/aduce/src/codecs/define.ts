import type { HasWidenedMatcher, MimeMatcher, MimeMatchersMustBeLiteral } from './mime';
import type { Codec, CodecShape } from './types';

export type CodecBrand = 'aduce:codec/brand';

/**
 * The branded codec, or the compile error for a widened matcher.
 *
 * The guard is on the return type, not the argument, so a wrapper passing its own type parameter
 * through still compiles. Take a simplified version of `defineBinaryCodec` in `@aduce/codecs`:
 *
 * ```ts
 * type ErrorIfNotLiteral<T> = string extends T ? { error: 'not literal' } : T;
 * declare const defineCodec: <const T extends string>(arg: ErrorIfNotLiteral<T>) => T;
 *
 * // Argument of type 'T' is not assignable to parameter of type 'ErrorIfNotLiteral<T>'.
 * const defineBinaryCodec = <T extends string>(arg: T) => defineCodec(arg);
 * ```
 *
 * A parameter has to be satisfied where the call is written, which is inside the wrapper, and
 * `string extends T` cannot resolve while `T` is a type parameter (TS doesn't know what `T` is
 * because `defineBinaryCodec` hasn't been invoked).
 * On the return, `(arg: T) => ErrorIfNotLiteral<T>`, the unresolved conditional is left to be
 * resolved at the wrapper's own call site instead. If `ErrorIfNotLiteral` returns an error, it
 * becomes the function's result, and a real TS error will happen at the first use of the codec.
 */
type CodecOrError<TBody, TData extends TBody, TMimeTypes extends readonly MimeMatcher[]> =
  HasWidenedMatcher<TMimeTypes> extends true
    ? MimeMatchersMustBeLiteral
    : Codec<TBody, TData, TMimeTypes>;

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
): CodecOrError<TBody, TData, TMimeTypes> => codec as CodecOrError<TBody, TData, TMimeTypes>;
