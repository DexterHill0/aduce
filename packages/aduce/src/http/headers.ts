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
 * A map from a lowercased header name to the compile error that forbids it. Each side declares its
 * own, as the reason a header is refused differs.
 */
export type HeaderGuards = Readonly<Record<string, unknown>>;

/**
 * Capitalises each `-` separated segment, so `content-type` becomes `Content-Type`.
 */
type TitleCaseHeader<TName extends string> =
  // Splits at the first `-`.
  TName extends `${infer THead}-${infer TRest}`
    ? // Capitalises the head and recurses on the rest.
      `${Capitalize<THead>}-${TitleCaseHeader<TRest>}`
    : // The last segment.
      Capitalize<TName>;

/**
 * The casings of a guarded name that an object literal is checked against. An object's keys cannot
 * be lowercased, so the common casings are enumerated.
 */
type HeaderCasings<TName extends string> = TName | TitleCaseHeader<TName> | Uppercase<TName>;

/**
 * The guarded names as optional properties, for headers supplied as an object literal. Intersect
 * it with an index signature for the names that are allowed.
 */
export type GuardedHeaderFields<TGuards extends HeaderGuards> = {
  // Each casing of each guarded name, typed as that name's compile error.
  readonly [TName in HeaderCasings<keyof TGuards & string>]?: TGuards[Lowercase<TName>];
};

type GuardedHeaderName<TGuards extends HeaderGuards, TName extends string> =
  // Lowercased, so every casing of a guarded name matches.
  Lowercase<TName> extends keyof TGuards
    ? // A guarded name becomes its compile error, which no string satisfies.
      TGuards[Lowercase<TName>]
    : TName;

type GuardedHeaderWrite<TGuards extends HeaderGuards> = <TName extends string>(
  // `TName` sits naked beside the conditional so it is inferred from the argument. The conditional
  // alone is not an inference site, so `TName` would widen to `string` and pass every name.
  name: TName & GuardedHeaderName<TGuards, TName>,
  value: string,
) => void;

/**
 * A `Headers` whose writes are refused for every name in `TGuards`, in any casing. Reads are
 * unrestricted, and a name only known as a `string` cannot be checked so it passes.
 */
export type GuardedHeaders<TGuards extends HeaderGuards> = Omit<Headers, 'append' | 'set'> & {
  readonly append: GuardedHeaderWrite<TGuards>;
  readonly set: GuardedHeaderWrite<TGuards>;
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
