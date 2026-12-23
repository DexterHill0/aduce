import type { AnyCodec, AnyRoute } from '@aduce/aduce';

import type {
  HandlerArgs,
  HandlerResult,
  RequestHandler,
  RouteHandlerOptions,
  RouteHandlerRefusal,
  RouteHandlersConfig,
} from './handler';
import { createRequestHandler } from './handler';

export type NextRouteParams = Record<string, string | readonly string[] | undefined>;

export type NextRouteContext = { readonly params: Promise<NextRouteParams> };

export type NextRouteFunction = (request: Request, context: NextRouteContext) => Promise<Response>;

const flattenParams = (params: NextRouteParams): Record<string, string> => {
  const flattened: Record<string, string> = {};

  if (!params) {
    return flattened;
  }

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }

    flattened[key] = Array.isArray(value) ? value.join('/') : (value as string);
  }

  return flattened;
};

export const toNextRoute =
  (handler: RequestHandler): NextRouteFunction =>
  async (request, context) => {
    return handler(request, flattenParams(await context.params));
  };

/**
 * The route's methods when it validates, or the compile error explaining why it does not.
 *
 * It is a named export so declaration emit can print it as `import("@aduce/server").RouteHandlerOrError<…>`.
 * Written inline, the conditional loses its alias and emit expands it down to `CompileError`, which
 * is nominal and so can only be printed as a reference a consumer's `.d.ts` has to be able to name.
 */
export type RouteHandlerOrError<
  TRoute extends AnyRoute,
  TCodecs extends readonly AnyCodec[],
  TErrorBody,
> = [RouteHandlerRefusal<TRoute, TCodecs, TErrorBody>] extends [never]
  ? Readonly<Record<TRoute['method'], NextRouteFunction>>
  : RouteHandlerRefusal<TRoute, TCodecs, TErrorBody>;

export type RouteHandlers<TErrorBody> = {
  readonly routeHandler: <
    const TRoute extends AnyRoute,
    const TCodecs extends readonly AnyCodec[] = readonly [],
  >(
    route: TRoute,
    run: (args: HandlerArgs<TRoute, TCodecs>) => Promise<HandlerResult<TRoute>>,
    options?: RouteHandlerOptions<TCodecs>,
  ) => RouteHandlerOrError<TRoute, TCodecs, TErrorBody>;
};

/**
 * Binds the options every route of an app shares, and returns `routeHandler` for its routes.
 *
 * `toErrorResponse` is currently the only field set here. It is shared between all routes as
 * they should all answer with one consistent shape.
 *
 * ```ts
 * export const { routeHandler } = createRouteHandlers({ toErrorResponse });
 * ```
 */
export const createRouteHandlers = <TErrorBody>(
  config: RouteHandlersConfig<TErrorBody>,
): RouteHandlers<TErrorBody> => ({
  routeHandler: (route, run, options) =>
    ({
      [route.method]: toNextRoute(
        createRequestHandler(route, run, { ...config, ...options }) as unknown as RequestHandler,
      ),
    }) as never,
});
