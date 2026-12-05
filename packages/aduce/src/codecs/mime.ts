import type { CompileError } from '../fetch/errors';

/**
 * A mime type is made up of `type/subtype; parameters`
 */

/** Matches any type. */
export type MimeTypeWildcard = { readonly wildcard: true };

/**
 * Matches any subtype. A `suffix` narrows it to subtypes carrying that suffix.
 * `{ wildcard: true, suffix: 'json' }` is `application/*+json` and matches `foo.bar+json`.
 *
 * A subtype with suffix is assumed to always be a wildcard, otherwise it could simply
 * be written as a string. For example, `{ suffix: 'json' }` (without a wildcard) would
 * just be `application/json`, which is easier written as a string.
 */
export type MimeSubtypeWildcard = {
  readonly wildcard: true;
  readonly suffix?: string;
};

export type MimeTypeMatcher = string | MimeTypeWildcard;
export type MimeSubtypeMatcher = string | MimeSubtypeWildcard;

export type MimePattern = {
  readonly type: MimeTypeMatcher;
  readonly subtype: MimeSubtypeMatcher;
};

/**
 * What a codec declares it can handle. A plain string is an exact literal match, whereas a pattern
 * is structural.
 *
 * A pattern is more general over a mime type, allowing conditions like "any subtype" or "any subtype
 * with this suffix". They are objects, not regexes, to allow for compile time matching and type
 * inference of bodies and return types based on a literal mime typed matched against a pattern.
 */
export type MimeMatcher = string | MimePattern;

export type ParsedMime = {
  readonly type: string;
  readonly subtype: string;
};

export const isMimePattern = (matcher: MimeMatcher): matcher is MimePattern =>
  typeof matcher !== 'string';

/** Undefined for anything that is not `type/subtype`, which no pattern should match anyway. */
export const parseMime = (mimeType: string): ParsedMime | undefined => {
  const separator = mimeType.indexOf('/');

  if (separator < 1 || separator === mimeType.length - 1) {
    return undefined;
  }

  return {
    type: mimeType.slice(0, separator),
    subtype: mimeType.slice(separator + 1),
  };
};

// Returns `true` if the matcher is a wildcard since anything will match a wildcard successfully.
const typeMatches = (matcher: MimeTypeMatcher, type: string): boolean =>
  typeof matcher === 'string' ? matcher === type : true;

const subtypeMatches = (matcher: MimeSubtypeMatcher, subtype: string): boolean => {
  if (typeof matcher === 'string') {
    return matcher === subtype;
  }

  // If there is no suffix, anything matches a wildcard.
  if (matcher.suffix === undefined) {
    return true;
  }

  return subtype.endsWith(`+${matcher.suffix}`);
};

export const mimePatternMatches = (pattern: MimePattern, parsed: ParsedMime): boolean =>
  typeMatches(pattern.type, parsed.type) && subtypeMatches(pattern.subtype, parsed.subtype);

export const describeMimeMatcher = (matcher: MimeMatcher): string => {
  if (!isMimePattern(matcher)) {
    return matcher;
  }

  const { type, subtype } = matcher;
  const formattedType = typeof type === 'string' ? type : '*';

  if (typeof subtype === 'string') {
    return `${formattedType}/${subtype}`;
  }

  return subtype.suffix === undefined
    ? `${formattedType}/*`
    : `${formattedType}/*+${subtype.suffix}`;
};

/**
 * If any of the literals in a matcher have been widened, whether that's a plain string
 * matcher or an object matcher, this will return true. This enforces, at definition site
 * (defineCodec), that nothing was widened. All downstream types for mime matching rely
 * on this check, otherwise a widened mime matcher would allow any mime type to match it,
 * breaking resolution.
 */
export type IsWidenedMatcher<TMatcher> = string extends TMatcher
  ? true
  : TMatcher extends MimePattern
    ? string extends TMatcher['type']
      ? true
      : string extends TMatcher['subtype']
        ? true
        : false
    : false;

export type MimeMatchersMustBeLiteral =
  CompileError<'A mime matcher widened to `string`, which would match every mime type. Declare `mimeTypes` inline, or with `as const`.'>;

export type MimeTypesMustBeLiteral =
  CompileError<'A mime type widened to `string`, which names no mime type and so resolves no codec. Declare `consumes` and `produces` inline, or with `as const`.'>;

/**
 * True when a mime type is not a literal, so no codec can be resolved from it.
 */
export type IsWidenedMime<TMimeType> = [string] extends [TMimeType] ? true : false;

/**
 * Makes any widened matcher a compile error. As this is enforced in `defineCodec`, this check
 * only has to happen once, rather than everywhere a mime matcher is consumed.
 *
 * It covers matchers alone. A plain mime type is guarded by `IsWidenedMime`.
 */
export type LiteralMimeMatchers<TMimeTypes extends readonly MimeMatcher[]> = {
  readonly [TIndex in keyof TMimeTypes]: IsWidenedMatcher<TMimeTypes[TIndex]> extends true
    ? MimeMatchersMustBeLiteral
    : TMimeTypes[TIndex];
};
