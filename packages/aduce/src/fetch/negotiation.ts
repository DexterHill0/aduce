import type { GuardedHeaderFields } from '../http/headers';
import type { HttpMethods, IsBodylessMethod } from '../http/method';
import type { CompileError } from '../utils/compile-error';
import type { NoProperties } from '../utils/types';

type UseContentTypeConfigOption =
  CompileError<'Providing the `Content-Type` header is forbidden. Use the `consumes` config option instead, as this will provide stricter type checking.'>;
type UseProducesConfigOption =
  CompileError<'Providing the `Accept` header is forbidden. Use the `produces` config option instead, as this will provide stricter type checking.'>;

/**
 * The request headers a caller may not set. Both are refused because `consumes` and `produces`
 * write them and take precedence, and declaring them through those options is stricter.
 */
export type RequestHeaderGuards = {
  readonly 'content-type': UseContentTypeConfigOption;
  readonly accept: UseProducesConfigOption;
};

export type CommonHeaders = GuardedHeaderFields<RequestHeaderGuards> & {
  readonly authorization?: string;
};

export type CustomHeaders<THeaders extends Record<string, string> = Record<string, never>> =
  CommonHeaders & Readonly<THeaders> & Readonly<Record<string, string | undefined>>;

/**
 * Headers for a passthrough request. No headers are forbidden here, as a passthrough does
 * not deal with codecs.
 */
type PassthroughHeaders = Readonly<Record<string, string | undefined>>;

export type HeadersFor<TPassthrough extends boolean> = TPassthrough extends true
  ? // Passthrough uses plain headers, and forwards an incoming request's `Headers` as they are.
    PassthroughHeaders | Headers
  : // Otherwise use the custom headers with forbidden options to prevent collisions with codecs.
    // A `Headers` instance is not accepted here: what goes into one is typed by `HeadersInit`, so
    // the guards above could not see it, and a plain object builds the same thing checked.
    CustomHeaders<Record<string, string>>;

export type Produces = readonly [string, ...string[]];

/**
 * What content a route or a fetch will accept and respond with.
 */
export type ContentNegotiation<
  TConsumes extends string = string,
  TProduces extends Produces = Produces,
> = {
  /**
   * The mime type of the data this endpoint accepts. It gives a type to `body`, sets the
   * `Content-Type` header, and chooses the codec that serializes the body.
   *
   * A single mime type rather than a list, as `Content-Type` carries one value and the caller
   * chooses it.
   *
   * Forbidden under `passthrough` as the body is relayed whole, so no codec is chosen and
   * no `Content-Type` is set automatically.
   */
  readonly consumes?: TConsumes;
  /**
   * The mime types this endpoint may produce, most preferred first. It sets the `Accept` header,
   * which is why supplying that header directly is forbidden, and why this takes a list.
   *
   * A response whose `Content-Type` matches none of them is an error.
   *
   * Forbidden under `passthrough`, as nothing is decoded and so there is no representation to
   * choose. Any `Accept` header given is forwarded as-is. Defaults to JSON alone.
   */
  readonly produces?: TProduces;
};

/**
 * `consumes` is dropped for a method that sends no body, as there is then nothing to serialize.
 */
export type NegotiationFor<
  TMethod extends HttpMethods,
  TConsumes extends string,
  TProduces extends Produces,
> = Pick<ContentNegotiation<string, TProduces>, 'produces'> &
  (IsBodylessMethod<TMethod> extends true
    ? NoProperties
    : Pick<ContentNegotiation<TConsumes>, 'consumes'>);
