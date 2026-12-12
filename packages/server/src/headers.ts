import type { CompileError, HeaderGuards } from '@aduce/aduce';
import { HttpHeader } from '@aduce/aduce';

type GuardsForName<TGuards extends HeaderGuards, TName extends string> = TName extends string
  ? // Lowercased, so every casing of a guarded name matches.
    // This is distributive, so `TName` is only checked against a single value in the
    // union at a time, otherwise if it was compared to the whole union it would never
    // match.
    Lowercase<TName> extends keyof TGuards
    ? TGuards[Lowercase<TName>]
    : never
  : never;

/**
 * A specific header name checked against guards. Unlike `GuardedHeaderFields`, this can take
 * a literal header name directly.
 *
 * See `{@link GuardedHeaderFields}` for keys that aren't literals.
 */
type GuardedHeaderName<TGuards extends HeaderGuards, TName extends string> = [
  GuardsForName<TGuards, TName>,
] extends [never]
  ? TName
  : // Return the compile error.
    GuardsForName<TGuards, TName>;

type GuardedHeaderWrite<TGuards extends HeaderGuards> = <TName extends string>(
  // `TName` is named explicitly so it is inferred from the argument. The conditional
  // alone is not an inference site, so `TName` would widen to `string` and always pass.
  name: TName & GuardedHeaderName<TGuards, TName>,
  value: string,
) => void;

/**
 * A `Headers` whose writes are forbidden for every name in `TGuards`, in any casing. Reads are
 * unrestricted.
 */
export type GuardedHeaders<TGuards extends HeaderGuards> = Omit<Headers, 'append' | 'set'> & {
  readonly append: GuardedHeaderWrite<TGuards>;
  readonly set: GuardedHeaderWrite<TGuards>;
};

type UseResponseAsOption =
  CompileError<'Setting the `Content-Type` header is forbidden. Return `response.as(mimeType, body)` instead.'>;

export const FORBIDDEN_RESPONSE_HEADERS = [HttpHeader.ContentType] as const;

type ResponseHeaderGuards = {
  readonly [TName in (typeof FORBIDDEN_RESPONSE_HEADERS)[number]]: UseResponseAsOption;
};

/**
 * The headers a handler writes the response through. See `{@link GuardedHeaders}`.
 */
export type ResponseHeaders = GuardedHeaders<ResponseHeaderGuards>;
