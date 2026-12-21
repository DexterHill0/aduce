import type { AnyCodec } from '../codecs/types';
import type { CapturedStatus, CaptureEnvelope, RequestEnvelope } from '../fetch/execute';
import { resolveCall } from '../fetch/execute';
import type { HeadersFor, Produces } from '../fetch/negotiation';
import type {
  CaptureOption,
  FetchEsque,
  RequestInitOptions,
  RequestOptions,
} from '../fetch/options';
import type { BodyType, CallResult, InferCallBody, InferErrorDetails } from '../fetch/schemas';
import { toRequestTarget, urlFor } from '../fetch/url';
import type { FetchPlugin } from '../plugins/types';
import type { DefaultParamsSerializer } from '../serializers/params';
import type { DefaultQuerySerializer } from '../serializers/query';
import type {
  AnyParamsSerializer,
  AnyQuery,
  AnyQuerySerializer,
  InferQueryType,
  ParamsOption,
  Serializers,
} from '../serializers/types';
import type { NoProperties, OrError, Prettify } from '../utils/types';
import type {
  AnyRoute,
  IsPassthroughRoute,
  PassthroughRoute,
  RouteBodySchema,
  RouteConsumes,
  RouteErrorSchema,
  RouteMimesRefusal,
  RouteProduces,
  RouteQuerySchema,
  RouteResponseSchema,
  SchemaRoute,
} from './define';

/**
 * `false` prevents forbidden headers, such as `Content-Type` from being specified.
 * A client's config is shared by every route on it, so it cannot know whether those headers are
 * allowed, so it forbids them as the stricter choice.
 */
type ClientHeaders = HeadersFor<false>;

/**
 * Normal headers keyed on the type of route.
 */
type RouteHeaders<TRoute extends AnyRoute> = HeadersFor<IsPassthroughRoute<TRoute>>;

/**
 * Config for a client which contains non-route-specific options.
 *
 * Must also not contain any client or sever specific options, as a client can be shared between both.
 */
export type ClientConfig<
  TCodecs extends readonly AnyCodec[] = readonly [],
  TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
  TParamsSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
> = RequestInitOptions & {
  readonly baseUrl?: string;
  /**
   * See `{@link RequestOptions.codecs}`.
   */
  readonly codecs?: TCodecs;
  readonly plugins?: readonly FetchPlugin[];
  readonly serializers?: Serializers<TQuerySerializer, TParamsSerializer>;
  readonly headers?: ClientHeaders;
  readonly customFetchImpl?: FetchEsque;
};

/**
 * The erased shape or `ClientConfig`.
 */
type AnyClientConfig = ClientConfig<readonly AnyCodec[], AnyQuerySerializer, AnyParamsSerializer>;

/**
 * The query, param and body a caller supplies when calling a route on the client.
 */
export type ClientOptions<
  TRoute extends AnyRoute,
  TCodecs extends readonly AnyCodec[] = readonly [],
  TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
  TParamsSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
> =
  // If it's a passthrough route.
  TRoute extends PassthroughRoute
    ? Prettify<
        // The `query` type comes from the serializer only, as there is no schema (undefined).
        {
          readonly query?: InferQueryType<TQuerySerializer, undefined>;
        } & BodyType<TRoute['method'], BodyInit> & // The `body` is simply `BodyInit` as no encoding or schema narrowing occurs.
          // The `params` is based on the path and serializer input.
          ParamsOption<TRoute['path'], TParamsSerializer>
      >
    : // Otherwise if it's a schema route.
      TRoute extends SchemaRoute
      ? Prettify<
          // The `query` type comes from the serializer, but narrowed if the schema is provided.
          {
            readonly query?: InferQueryType<TQuerySerializer, RouteQuerySchema<TRoute>>;
          } & BodyType<
            // The `body` type is the codec selected by `consumes`, narrowed by the schema if provided.
            TRoute['method'],
            InferCallBody<RouteBodySchema<TRoute>, TCodecs, RouteConsumes<TRoute>>
          > &
            // Params is the same as passthrough.
            ParamsOption<TRoute['path'], TParamsSerializer>
        >
      : never;

/**
 * What a route call resolves to.
 *
 * If a `{@link SchemaRoute.schemas.response}` is provided, it returns that type (as long as the
 * output of the schema is decodable by one of the codecs matching one of the `produces` mime types)
 * otherwise it's a union of the codecs' outputs.
 */
export type ClientResult<
  TRoute extends AnyRoute,
  TCodecs extends readonly AnyCodec[] = readonly [],
  TMimeTypes extends string = RouteProduces<TRoute>[number],
> = CallResult<IsPassthroughRoute<TRoute>, RouteResponseSchema<TRoute>, TCodecs, TMimeTypes>;

/**
 * The mimes one call may narrow `produces` to, which are the route's own.
 *
 * `never` for a passthrough route, which has no content negotiation.
 */
type CallProduces<TRoute extends AnyRoute> =
  IsPassthroughRoute<TRoute> extends true ? never : RouteProduces<TRoute>[number];

/**
 * The options for a single route call.
 */
export type CallOptions<
  TRoute extends AnyRoute,
  // A union of the route's mimes rather than a `Produces` tuple, as the option holds any non-empty
  // selection of them, rather than a constant length tuple.
  TCallProduces extends string = CallProduces<TRoute>,
  TCodecs extends readonly AnyCodec[] = readonly [],
  TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
  TParamsSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
> = ClientOptions<TRoute, TCodecs, TQuerySerializer, TParamsSerializer> &
  RequestInitOptions & {
    readonly headers?: RouteHeaders<TRoute>;
    /**
     * See `{@link RequestOptions.label}`.
     */
    readonly label?: string;
  } & ([TCallProduces] extends [never]
    ? NoProperties
    : {
        /**
         * Narrows the route's `produces` to the mimes this one call will take, which is what
         * `Accept` is sent as and which codec decodes the reply. Omitted, the route's own list
         * applies.
         *
         * Use it where one route serves several representations and the caller picks at runtime,
         * such as a download route offering multiple formats.
         */
        readonly produces?: readonly [TCallProduces, ...TCallProduces[]];
      });

/**
 * Returns the type that `{@link AduceError.details}` will contain.
 * `unknown` when the route declares none, which is also what a passthrough returns as it can never throw.
 */
export type RouteErrorDetails<TRoute extends AnyRoute> = TRoute extends PassthroughRoute
  ? unknown
  : InferErrorDetails<RouteErrorSchema<TRoute>>;

/**
 * The erased shape of `CallOptions`.
 */
type ErasedOptions = {
  readonly capture?: CaptureOption;
  readonly label?: string;
  readonly body?: unknown;
  readonly query?: AnyQuery;
  readonly params?: Record<string, string>;
  readonly produces?: Produces;
};

/**
 * A single callable route on the client. It can be called as normal, or the property `url`
 * on the route function can be called to return the resolve URL without calling the route
 * itself.
 */
export type RouteMethod<
  TRoute extends AnyRoute,
  TCodecs extends readonly AnyCodec[] = readonly [],
  TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
  TParamsSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
> = {
  /**
   * `capture` hands back the statuses it contains instead of throwing them, so a route's `error`
   * schema shows up in the result and `error.status` narrows to what was captured.
   *
   * Declared first because `Parameters` and `ReturnType` resolve to the last overload, which has
   * to be the throwing form as that is the default. `@aduce/react-query` reads both of those to
   * type a hook's options and data, and flipping the order retypes every one of them to the
   * capture envelope without erroring here.
   */
  <
    const TCapture extends CaptureOption,
    const TProduces extends CallProduces<TRoute> = CallProduces<TRoute>,
  >(
    options: CallOptions<TRoute, TProduces, TCodecs, TQuerySerializer, TParamsSerializer> & {
      readonly capture: TCapture;
    },
  ): Promise<
    CaptureEnvelope<
      ClientResult<TRoute, TCodecs, TProduces>,
      RouteErrorDetails<TRoute>,
      CapturedStatus<TCapture>
    >
  >;
  <const TProduces extends CallProduces<TRoute> = CallProduces<TRoute>>(
    options: CallOptions<TRoute, TProduces, TCodecs, TQuerySerializer, TParamsSerializer> & {
      readonly capture?: undefined;
    },
  ): Promise<RequestEnvelope<ClientResult<TRoute, TCodecs, TProduces>>>;
} & {
  /**
   * The definition this method was bound to, so a caller holding only the method can still read
   * the `method` and `path` that identify the endpoint.
   */
  readonly route: TRoute;
  /**
   * Returns the URL for this route, with path params and query params resolved. Stays relative
   * if a relative base URL is provided.
   *
   * NOTE: A plugin's `init` can replace the options a request is built from. This will not apply here
   * as it is synchronous. A plugin that rewrites `baseUrl`, `query` or the serializers will change
   * where a call goes without changing what this returns.
   */
  readonly url: (
    options: ClientOptions<TRoute, TCodecs, TQuerySerializer, TParamsSerializer>,
  ) => string;
};

/**
 * Check that every mime in `consumes` and `produces` resolves a codec, otherwise it returns a
 * compile error.
 *
 * Per route rather than on the whole client, so one unusable route fails where it is called rather
 * than taking every other route down with it.
 */
type RouteMethodOrError<
  TRoute extends AnyRoute,
  TCodecs extends readonly AnyCodec[],
  TQuerySerializer extends AnyQuerySerializer,
  TParamsSerializer extends AnyParamsSerializer,
  TMissing = RouteMimesRefusal<TRoute, TCodecs>,
> = OrError<TMissing, RouteMethod<TRoute, TCodecs, TQuerySerializer, TParamsSerializer>>;

/**
 * The client containing the routes, under the names they were given.
 */
export type Client<
  TRoutes extends Readonly<Record<string, AnyRoute>>,
  TCodecs extends readonly AnyCodec[] = readonly [],
  TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
  TParamsSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
> = {
  readonly [TName in keyof TRoutes]: RouteMethodOrError<
    TRoutes[TName],
    TCodecs,
    TQuerySerializer,
    TParamsSerializer
  >;
};

/**
 * `routeName` is not a request option, as a caller using `fetch` directly has no client to take a
 * name from.
 */
type NamedRequestOptions = RequestOptions & { readonly routeName: string };

/**
 * What a schema route negotiates with, which the call may narrow.
 */
const negotiationFor = (route: SchemaRoute, options: ErasedOptions) => {
  // A call's own `produces` wins, as it names which of the route's representations this one call
  // takes.
  const produces = options.produces ?? route.produces;

  return {
    schemas: {
      //  Only the schemas this side validates are forwarded, which are the ones describing what it
      // receives. `body` and `query` describe what the client sends, so they only type the call. Sending
      // them wouldn't be bad, just unnecessary.
      response: route.schemas?.response,
      error: route.schemas?.error,
    },
    ...(route.consumes ? { consumes: route.consumes } : {}),
    ...(produces ? { produces } : {}),
  };
};

const toCallOptions = (
  config: AnyClientConfig,
  route: AnyRoute,
  routeName: string,
  options: ErasedOptions,
): NamedRequestOptions =>
  ({
    ...config,
    ...options,
    method: route.method,
    routeName,
    ...(route.passthrough ? { passthrough: true } : negotiationFor(route, options)),
    // `body` is `unknown` here, as only the call site knows which codec will encode it.
  }) as NamedRequestOptions;

const callRoute = (
  config: AnyClientConfig,
  route: AnyRoute,
  routeName: string,
  options: ErasedOptions,
): Promise<unknown> => resolveCall(route.path, toCallOptions(config, route, routeName, options));

/**
 * The URL a call would be sent to.
 *
 * This behaves slightly differently to `resolveRequestUrl`, as that must always return a fully
 * qualified URL, as it's what's used in the request. Instead, this is to show what the URL
 * would be without needing to fetch it. Therefore, this will stay relative if the base URL is
 * not provided, or the base URL is also relative.
 */
const resolveUrl = (
  config: AnyClientConfig,
  route: AnyRoute,
  routeName: string,
  options: ErasedOptions,
): string => toRequestTarget(urlFor(route.path, toCallOptions(config, route, routeName, options)));

/**
 * Creates a client, which is made up of many routes. The client can share common config between
 * all routes, such as available codecs, base URL, etc.
 *
 * The returned object's keys are of the same name as the routes passed in.
 */
export const createClient = <
  const TRoutes extends Readonly<Record<string, AnyRoute>>,
  const TCodecs extends readonly AnyCodec[] = readonly [],
  TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
  TParamsSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
>(
  config: ClientConfig<TCodecs, TQuerySerializer, TParamsSerializer>,
  routes: TRoutes,
): Client<TRoutes, TCodecs, TQuerySerializer, TParamsSerializer> => {
  const client: Record<string, unknown> = {};

  for (const [routeName, route] of Object.entries(routes)) {
    const routeMethod = (options: ErasedOptions) => callRoute(config, route, routeName, options);

    client[routeName] = Object.assign(routeMethod, {
      route,
      url: (options: ErasedOptions) => resolveUrl(config, route, routeName, options),
    });
  }

  return client as Client<TRoutes, TCodecs, TQuerySerializer, TParamsSerializer>;
};
