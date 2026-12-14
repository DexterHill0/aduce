export const HttpHeader = {
  Accept: 'accept',
  Allow: 'allow',
  Authorization: 'authorization',
  CacheControl: 'cache-control',
  ContentType: 'content-type',
  RequestId: 'x-request-id',
} as const;

export type HttpHeaders = (typeof HttpHeader)[keyof typeof HttpHeader];

/**
 * A map from a lowercased header name to a compile error.
 */
export type HeaderGuards = Readonly<Record<string, unknown>>;

/**
 * Capitalises each `-` separated segment. E.G. `content-type` becomes `Content-Type`.
 */
type TitleCaseHeader<TName extends string> =
  // Splits at the first `-`.
  TName extends `${infer THead}-${infer TRest}`
    ? // Capitalises the head and recurses on the rest.
      `${Capitalize<THead>}-${TitleCaseHeader<TRest>}`
    : // The last segment.
      Capitalize<TName>;

/**
 * The different casings of a header name that are not allowed.
 */
type HeaderCasings<TName extends string> =
  | TName
  | Lowercase<TName>
  | TitleCaseHeader<TName>
  | Uppercase<TName>;

/**
 * A map of different header name casings to compile errors. This is used for fetch and route call
 * options, as those don't take headers as a literal object so we can't check the exact keys the user
 * used, only predefine some as compile errors.
 *
 * Any keys that aren't literals and are just plain strings will not work with this check, so they
 * are dropped at runtime instead in `{@link dropHeaders}`.
 */
export type GuardedHeaderFields<TGuards extends HeaderGuards> = {
  readonly [TName in keyof TGuards as HeaderCasings<TName & string>]?: TGuards[TName];
};

/**
 * A copy of `headers` with every name in `names` removed, in any casing.
 */
export const dropHeaders = (headers: Headers, forbiddenNames: readonly string[]): Headers => {
  const kept = new Headers(headers);

  for (const name of forbiddenNames) {
    // `Headers` matches names case insensitively, so every casing is removed.
    kept.delete(name);
  }

  return kept;
};

export const mergeHeaders = (
  ...sources: readonly (HeadersInit | Record<string, string | undefined> | undefined)[]
): Headers => {
  const merged = new Headers();

  for (const source of sources) {
    if (!source) {
      continue;
    }

    if (source instanceof Headers) {
      source.forEach((value, key) => {
        merged.set(key, value);
      });

      continue;
    }

    const entries = Array.isArray(source) ? source : Object.entries(source);

    for (const [key, value] of entries) {
      if (value !== undefined) {
        merged.set(key, value);
      }
    }
  }

  return merged;
};
