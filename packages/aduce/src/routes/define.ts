import type {
  ConsumesHasMimeWithNoCodec,
  MimesWithoutCodec,
  ProducesHasMimeWithNoCodec,
} from '../codecs/resolve';
import type { AnyCodec } from '../codecs/types';
import type { ContentNegotiation } from '../fetch/negotiation';
import type { SchemaFields } from '../fetch/schemas';
import type { DefaultContentType } from '../http/content-type';
import type { HttpMethods, IsBodylessMethod } from '../http/method';
import type { Brand } from '../utils/brand';
import type { CompileError } from '../utils/compile-error';
import type { DistributiveOmit, OrError } from '../utils/types';

type RouteBrand = 'aduce:route/brand';

/**
 * A route that decodes and validates the query params and body, and encodes the return value.
 *
 * It can be used for endpoints where data needs to be transformed, added, etc.
 */
export type SchemaRoute<TMethod extends HttpMethods = HttpMethods> = ContentNegotiation & {
  readonly path: string;
  readonly method: TMethod;
  readonly passthrough?: false;
  /**
   * The shape of each payload. See `{@link SchemaFields}`.
   */
  readonly schemas?: SchemaFields;
};

export type IsPassthroughRoute<TRoute> = TRoute extends PassthroughRoute ? true : false;

type RouteSchema<TRoute, TField extends keyof SchemaFields> = TRoute extends SchemaRoute
  ? NonNullable<TRoute['schemas']>[TField]
  : undefined;
export type RouteBodySchema<TRoute> = RouteSchema<TRoute, 'body'>;
export type RouteQuerySchema<TRoute> = RouteSchema<TRoute, 'query'>;
export type RouteResponseSchema<TRoute> = RouteSchema<TRoute, 'response'>;
export type RouteErrorSchema<TRoute> = RouteSchema<TRoute, 'error'>;

/**
 * A route with no payload. Query params and body are not decoded or validated. The return
 * type of the handler (if there is one) is a plain `Response` with no validation.
 *
 * Used when the handler doesn't need to inspect request values, such as a binary or
 * streamed request, therefore it adds less overhead.
 */
export type PassthroughRoute = {
  readonly path: string;
  readonly method: HttpMethods;
  readonly passthrough: true;
};

type RouteShape = SchemaRoute | PassthroughRoute;

/**
 * A constraint rather than an argument or default. See `AnyQuerySerializer` for the reason.
 */
export type AnyRoute = Brand<RouteBrand, RouteShape>;

/**
 * Returns the mime type of a route's `consumes`.
 */
export type RouteConsumes<TRoute extends SchemaRoute> = TRoute['consumes'] extends string
  ? TRoute['consumes']
  : // Default to JSON is unspecified.
    DefaultContentType;

/**
 * Returns the array of mime types of a route's `produces`.
 *
 * Accepts any route so all route kinds can share the type. However, a passthrough route
 * declares none, so the default returned is unused.
 */
export type RouteProduces<TRoute> = TRoute extends { readonly produces: readonly string[] }
  ? TRoute['produces']
  : // Defaults to JSON if unspecified.
    readonly [DefaultContentType];

type ConsumesWithoutCodec<TRoute, TCodecs extends readonly AnyCodec[]> = TRoute extends SchemaRoute
  ? // `consumes` describes a request body, and a bodyless method sends none, so the mime is never
    // read and no codec has to exist for it.
    IsBodylessMethod<TRoute['method']> extends true
    ? never
    : MimesWithoutCodec<TCodecs, RouteConsumes<TRoute>>
  : never;

/**
 * The compile error naming the mimes a route declares that no codec can carry, or `never` when all
 * of them resolve.
 *
 * A route is defined before the codecs are known, so `defineRoute` cannot answer this. Both the
 * client and the route handler apply it, as either one can be the side holding the wrong codecs.
 */
export type RouteMimesRefusal<
  TRoute extends AnyRoute,
  TCodecs extends readonly AnyCodec[],
  TUnproducible extends string = MimesWithoutCodec<TCodecs, RouteProduces<TRoute>[number]>,
  TUnconsumable extends string = ConsumesWithoutCodec<TRoute, TCodecs>,
> = [TUnproducible] extends [never]
  ? [TUnconsumable] extends [never]
    ? never
    : ConsumesHasMimeWithNoCodec<TUnconsumable>
  : ProducesHasMimeWithNoCodec<TUnproducible>;

export type RouteBodyNotAllowedForMethod<TMethod extends string> =
  CompileError<`A "${TMethod}" route cannot declare a body schema, as the method sends no body.`>;

/**
 * Compile error for a bodyless method that declares a body schema, or `never` otherwise.
 */
type RouteBodyRefusal<TRoute> =
  // Matches the `method` and `schema` properties specifically, as `RouteShape` has no `schemas`
  // sinces it's a union with PassthroughRoute, and `definePath` uses `SchemaRoute` but with
  // `path` omitted, so no type describes the shape needed, besides an explicit literal.
  TRoute extends {
    readonly method: infer TMethod extends HttpMethods;
    readonly schemas: infer TSchemas;
  }
    ? IsBodylessMethod<TMethod> extends true
      ? 'body' extends keyof TSchemas
        ? // If it is a bodyless method and the schemas contain a `body` key, return an error.
          RouteBodyNotAllowedForMethod<TMethod>
        : never
      : never
    : never;

/**
 * The branded route, or the compile error explaining why it was refused.
 */
type RouteOrError<TRoute extends RouteShape> = OrError<
  RouteBodyRefusal<TRoute>,
  Brand<RouteBrand, TRoute>
>;

/**
 * Defines the shape of a singular, reusable API route.
 */
export const defineRoute = <const TRoute extends RouteShape>(route: TRoute): RouteOrError<TRoute> =>
  route as RouteOrError<TRoute>;

/**
 * One route within a path group. The path comes from the option in `definePath`.
 */
type PathOperation = DistributiveOmit<RouteShape, 'path'>;

/**
 * `RouteBodyRefusal` across every route in a path group, or `never` when each one is allowed its
 * body schema.
 */
type OperationBodyRefusal<TOperations> = {
  readonly [TName in keyof TOperations]: RouteBodyRefusal<TOperations[TName]>;
}[keyof TOperations];

/**
 * Returns an object containing the routes defined in the group, where the keys are
 * the names of the routes.
 */
type RoutesForPath<
  TPath extends string,
  TOperations extends Readonly<Record<string, PathOperation>>,
> = {
  readonly [TName in keyof TOperations]: Brand<
    RouteBrand,
    // Inserts the path back, as it was specified on the group rather than per-route.
    TOperations[TName] & { readonly path: TPath }
  >;
};

/**
 * The branded routes of the group, or the compile error from whichever operation was refused.
 */
type PathOrError<
  TPath extends string,
  TOperations extends Readonly<Record<string, PathOperation>>,
> = OrError<OperationBodyRefusal<TOperations>, RoutesForPath<TPath, TOperations>>;

/**
 * Groups multiple HTTP operations on a single endpoint, allowing the same URL and path params
 * to be shared across all.
 *
 * They keys are the operation names, so the result can be destructured into variables of the
 * same name. It functions as if `defineRoute` was called multiple times for each method of
 * the endpoint.
 */
export const definePath = <
  const TPath extends string,
  const TOperations extends Readonly<Record<string, PathOperation>>,
>(
  path: TPath,
  operations: TOperations,
): PathOrError<TPath, TOperations> => {
  const pathRoutes: Record<string, PathOperation & { path: TPath }> = {};

  for (const [operationName, operation] of Object.entries(operations)) {
    // Add back the path, which was passed once on the group rather than per operation.
    pathRoutes[operationName] = { ...operation, path };
  }

  return pathRoutes as PathOrError<TPath, TOperations>;
};
