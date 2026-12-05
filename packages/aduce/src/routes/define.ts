import type { DefaultContentType } from '../constants';
import type { CompileError } from '../fetch/errors';
import type { HttpMethods, IsBodylessMethod } from '../fetch/method';
import type { ContentNegotiation } from '../fetch/options';
import type { StandardSchemaV1 } from '../standard-schema';
import type { Brand } from '../utils/brand';
import type { DistributiveOmit } from '../utils/types';

export type RouteBrand = 'aduce:route/brand';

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
   * The shape of each payload. A schema is validated by whichever side receives what it describes,
   * so each one runs once per request rather than twice on the request and response..
   */
  readonly schemas: {
    /**
     * Used on the client to type `body`. Used on the handler (if there is one) as validation.
     *
     */
    readonly body?: StandardSchemaV1;
    /**
     * Used on the client to type `query`. Used on the handler (if there is one) as validation.
     */
    readonly query?: StandardSchemaV1;
    /**
     * Validated on the client. Used on the handler (if there is one) as the return type.
     */
    readonly response?: StandardSchemaV1;
  };
};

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

export type RouteShape = SchemaRoute | PassthroughRoute;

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
 */
export type RouteProduces<TRoute extends SchemaRoute> = TRoute['produces'] extends readonly string[]
  ? TRoute['produces']
  : // Defaults to JSON if unspecified.
    readonly [DefaultContentType];

export type RouteBodyNotAllowedForMethod<TMethod extends string> =
  CompileError<`A "${TMethod}" route cannot declare a body schema, as the method sends no body.`>;

/**
 * Compile error for a bodyless method that declares a body schema, or `never` otherwise.
 */
export type RouteBodyNotAllowed<TRoute> =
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
 * Defines the shape of a singular, reusable API route.
 */
export const defineRoute = <const TRoute extends RouteShape>(
  route: TRoute,
): [RouteBodyNotAllowed<TRoute>] extends [never]
  ? Brand<RouteBrand, TRoute>
  : RouteBodyNotAllowed<TRoute> =>
  route as [RouteBodyNotAllowed<TRoute>] extends [never]
    ? Brand<RouteBrand, TRoute>
    : RouteBodyNotAllowed<TRoute>;

/**
 * One route within a path group. The path comes from the option in `definePath`.
 */
export type PathOperation = DistributiveOmit<RouteShape, 'path'>;

/**
 * `RouteBodyNotAllowed` compile error for multiple routes in a path group.
 */
type OperationBodyNotAllowed<TOperations> = {
  readonly [TName in keyof TOperations]: RouteBodyNotAllowed<TOperations[TName]>;
}[keyof TOperations];

/**
 * Returns an object containing the routes defined in the group, where the keys are
 * the names of the routes.
 */
export type RoutesForPath<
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
): [OperationBodyNotAllowed<TOperations>] extends [never]
  ? RoutesForPath<TPath, TOperations>
  : OperationBodyNotAllowed<TOperations> => {
  const routes: Record<string, PathOperation & { path: TPath }> = {};

  for (const [name, operation] of Object.entries(operations)) {
    // Add back the path.
    routes[name] = { ...operation, path };
  }

  return routes as [OperationBodyNotAllowed<TOperations>] extends [never]
    ? RoutesForPath<TPath, TOperations>
    : OperationBodyNotAllowed<TOperations>;
};
