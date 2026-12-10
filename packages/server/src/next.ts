/* eslint-disable no-restricted-syntax */

import type { AnyCodec, AnyRoute } from '@aduce/aduce';
import { HttpStatus } from '@aduce/aduce';

import { RouteError } from './errors';
import type {
  HandlerArgs,
  HandlerResult,
  RequestHandler,
  RouteCodecsIncompatible,
  RouteHandlerOptions,
} from './handler';
import { createRequestHandler } from './handler';

export type NextRouteParams = Record<string, string | readonly string[] | undefined>;

export type NextRouteContext = { readonly params: Promise<NextRouteParams> };

export type NextRouteFunction = (request: Request, context: NextRouteContext) => Promise<Response>;

export const NextRouteErrorKind = {
  NotFound: 'not-found',
  MethodNotAllowed: 'method-not-allowed',
} as const;

export type NextRouteErrorKinds = (typeof NextRouteErrorKind)[keyof typeof NextRouteErrorKind];

export class RouteNotFoundError extends RouteError<typeof NextRouteErrorKind.NotFound> {
  readonly pathname: string;

  constructor(pathname: string) {
    super(`No route matches "${pathname}".`, HttpStatus.NotFound, NextRouteErrorKind.NotFound);

    this.name = 'RouteNotFoundError';
    this.pathname = pathname;
  }
}

export class MethodNotAllowedError extends RouteError<typeof NextRouteErrorKind.MethodNotAllowed> {
  readonly pathname: string;
  readonly allowed: readonly string[];

  constructor(pathname: string, allowed: readonly string[]) {
    super(
      `"${pathname}" does not accept that method. Allowed: ${allowed.join(', ')}.`,
      HttpStatus.MethodNotAllowed,
      NextRouteErrorKind.MethodNotAllowed,
    );

    this.name = 'MethodNotAllowedError';
    this.pathname = pathname;
    this.allowed = allowed;
  }
}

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

export const routeHandler = <
  const TRoute extends AnyRoute,
  const TCodecs extends readonly AnyCodec[] = readonly [],
>(
  route: TRoute,
  run: (args: HandlerArgs<TRoute, TCodecs>) => Promise<HandlerResult<TRoute>>,
  options: RouteHandlerOptions<TCodecs> = {},
): [RouteCodecsIncompatible<TRoute, TCodecs>] extends [never]
  ? Readonly<Record<TRoute['method'], NextRouteFunction>>
  : RouteCodecsIncompatible<TRoute, TCodecs> =>
  ({
    [route.method]: toNextRoute(
      createRequestHandler(route, run, options) as unknown as RequestHandler,
    ),
  }) as [RouteCodecsIncompatible<TRoute, TCodecs>] extends [never]
    ? Readonly<Record<TRoute['method'], NextRouteFunction>>
    : RouteCodecsIncompatible<TRoute, TCodecs>;

export type RouteEntry<TRoute extends AnyRoute = AnyRoute> = {
  readonly route: TRoute;
  readonly run: (args: never) => Promise<unknown>;
};

export const handle = <const TRoute extends AnyRoute>(
  route: TRoute,
  run: (args: HandlerArgs<TRoute>) => Promise<HandlerResult<TRoute>>,
): RouteEntry<TRoute> => ({ route, run }) as RouteEntry<TRoute>;
