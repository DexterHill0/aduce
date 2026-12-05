/* eslint-disable no-restricted-syntax */

import type { AnyCodec, AnyRoute } from '@aduce/aduce';
import { HttpHeader, HttpStatus } from '@aduce/aduce';

import { RouteError } from './errors';
import type {
  HandlerArgs,
  HandlerResult,
  RequestHandler,
  RouteCodecsIncompatible,
  RouteHandlerOptions,
} from './handler';
import { createRequestHandler, respondToError } from './handler';

const PARAM_PREFIX = ':';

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
    super(`No route matches "${pathname}".`, NextRouteErrorKind.NotFound, HttpStatus.NotFound);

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
      NextRouteErrorKind.MethodNotAllowed,
      HttpStatus.MethodNotAllowed,
    );

    this.name = 'MethodNotAllowedError';
    this.pathname = pathname;
    this.allowed = allowed;
  }
}

const flattenParams = (params: NextRouteParams): Record<string, string> => {
  const flattened: Record<string, string> = {};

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
  async (request, context) =>
    handler(request, flattenParams(await context.params));

export const routeHandler = <
  const TRoute extends AnyRoute,
  const TCodecs extends readonly AnyCodec[] = readonly [],
>(
  route: TRoute,
  run: (args: HandlerArgs<TRoute>) => Promise<HandlerResult<TRoute, TCodecs>>,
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

type CompiledRoute = {
  readonly segments: readonly string[];
  readonly dynamicCount: number;
  readonly method: string;
  readonly handler: RequestHandler;
};

const toSegments = (path: string): readonly string[] =>
  path.split('/').filter((segment) => segment !== '');

const catchAllSegments = (params: NextRouteParams): readonly string[] => {
  for (const value of Object.values(params)) {
    if (Array.isArray(value)) {
      return value;
    }
  }

  return [];
};

const matchSegments = (
  routeSegments: readonly string[],
  requestSegments: readonly string[],
): Record<string, string> | undefined => {
  if (routeSegments.length !== requestSegments.length) {
    return undefined;
  }

  const params: Record<string, string> = {};

  for (const [index, routeSegment] of routeSegments.entries()) {
    const requestSegment = requestSegments[index] ?? '';

    if (routeSegment.startsWith(PARAM_PREFIX)) {
      params[routeSegment.slice(PARAM_PREFIX.length)] = requestSegment;

      continue;
    }

    if (routeSegment !== requestSegment) {
      return undefined;
    }
  }

  return params;
};

const compileEntries = <const TCodecs extends readonly AnyCodec[]>(
  entries: readonly RouteEntry[],
  options: RouteHandlerOptions<TCodecs>,
): readonly CompiledRoute[] => {
  const compiled: CompiledRoute[] = [];
  const seen = new Set<string>();

  for (const { route, run } of entries) {
    const key = `${route.method} ${route.path}`;

    if (seen.has(key)) {
      throw new Error(`The catch all was given more than one route for "${key}".`);
    }

    seen.add(key);

    const segments = toSegments(route.path);

    compiled.push({
      segments,
      dynamicCount: segments.filter((segment) => segment.startsWith(PARAM_PREFIX)).length,
      method: route.method,
      handler: createRequestHandler(
        route,
        run as unknown as (args: HandlerArgs<AnyRoute>) => Promise<HandlerResult<AnyRoute>>,
        options,
      ) as unknown as RequestHandler,
    });
  }

  return compiled.sort((left, right) => left.dynamicCount - right.dynamicCount);
};

export const catchAllHandler = <
  const TEntries extends readonly RouteEntry[],
  const TCodecs extends readonly AnyCodec[] = readonly [],
>(
  entries: TEntries,
  options: RouteHandlerOptions<TCodecs> = {},
): [RouteCodecsIncompatible<TEntries[number]['route'], TCodecs>] extends [never]
  ? Readonly<Record<string, NextRouteFunction>>
  : RouteCodecsIncompatible<TEntries[number]['route'], TCodecs> => {
  const compiled = compileEntries(entries, options);
  const methods = [...new Set(compiled.map(({ method }) => method))];
  const toErrorResponse = options.toErrorResponse;

  const route: NextRouteFunction = async (request, context) => {
    const segments = catchAllSegments(await context.params);
    const allowed = new Set<string>();

    for (const candidate of compiled) {
      const params = matchSegments(candidate.segments, segments);

      if (!params) {
        continue;
      }

      if (candidate.method !== request.method) {
        allowed.add(candidate.method);

        continue;
      }

      return candidate.handler(request, params);
    }

    const { pathname } = new URL(request.url);

    const error =
      allowed.size > 0
        ? new MethodNotAllowedError(pathname, [...allowed])
        : new RouteNotFoundError(pathname);

    const headers = new Headers(
      allowed.size > 0 ? { [HttpHeader.Allow]: [...allowed].join(', ') } : {},
    );

    return respondToError(error, headers, toErrorResponse);
  };

  return Object.fromEntries(methods.map((method) => [method, route])) as [
    RouteCodecsIncompatible<TEntries[number]['route'], TCodecs>,
  ] extends [never]
    ? Readonly<Record<string, NextRouteFunction>>
    : RouteCodecsIncompatible<TEntries[number]['route'], TCodecs>;
};
