import type { RouteErrorDetails, ThrowFalseResult } from '@aduce/aduce';
import type { UseQueryOptions, UseSuspenseQueryOptions } from '@tanstack/react-query';
import { queryOptions } from '@tanstack/react-query';

import type { AnyRouteMethod, ErrorOf, OptionsOf, ResultOf, RouteOf } from './client';
import type { CacheableRoute } from './errors';
import type { RouteQueryKey } from './keys';
import { routeKey } from './keys';

export type SafeResultOf<TMethod extends AnyRouteMethod> = ThrowFalseResult<
  ResultOf<TMethod>,
  RouteErrorDetails<RouteOf<TMethod>>
>;

export type RouteQueryOverrides<TMethod extends AnyRouteMethod, TError = ErrorOf<TMethod>> = Omit<
  UseQueryOptions<ResultOf<TMethod>, TError, ResultOf<TMethod>, RouteQueryKey>,
  'queryKey' | 'queryFn'
>;

export type RouteSuspenseQueryOverrides<
  TMethod extends AnyRouteMethod,
  TError = ErrorOf<TMethod>,
> = Omit<
  UseSuspenseQueryOptions<ResultOf<TMethod>, TError, ResultOf<TMethod>, RouteQueryKey>,
  'queryKey' | 'queryFn'
>;

export type RouteSafeQueryOverrides<TMethod extends AnyRouteMethod> = Omit<
  UseQueryOptions<SafeResultOf<TMethod>, never, SafeResultOf<TMethod>, RouteQueryKey>,
  'queryKey' | 'queryFn'
>;

const callWith = <TMethod extends AnyRouteMethod>(
  method: TMethod,
  options: OptionsOf<TMethod>,
  extra: Record<string, unknown>,
) => method({ ...(options as object), ...extra } as OptionsOf<TMethod>);

export const createRouteQueryOptions = <
  const TMethod extends AnyRouteMethod,
  TError = ErrorOf<TMethod>,
>(
  method: TMethod & CacheableRoute<RouteOf<TMethod>>,
  options: OptionsOf<TMethod>,
  overrides?: RouteQueryOverrides<TMethod, TError>,
) =>
  queryOptions<ResultOf<TMethod>, TError, ResultOf<TMethod>, RouteQueryKey>({
    ...overrides,
    queryKey: routeKey(method.route, options),
    queryFn: ({ signal }) =>
      callWith(method as TMethod, options, { signal }) as Promise<ResultOf<TMethod>>,
  });

export const createRouteSuspenseQueryOptions = <
  const TMethod extends AnyRouteMethod,
  TError = ErrorOf<TMethod>,
>(
  method: TMethod & CacheableRoute<RouteOf<TMethod>>,
  options: OptionsOf<TMethod>,
  overrides?: RouteSuspenseQueryOverrides<TMethod, TError>,
) =>
  createRouteQueryOptions<TMethod, TError>(
    method,
    options,
    overrides as RouteQueryOverrides<TMethod, TError>,
  );

export const createRouteSafeQueryOptions = <const TMethod extends AnyRouteMethod>(
  method: TMethod & CacheableRoute<RouteOf<TMethod>>,
  options: OptionsOf<TMethod>,
  overrides?: RouteSafeQueryOverrides<TMethod>,
) =>
  queryOptions<SafeResultOf<TMethod>, never, SafeResultOf<TMethod>, RouteQueryKey>({
    ...overrides,
    queryKey: routeKey(method.route, options),
    queryFn: ({ signal }) =>
      callWith(method as TMethod, options, { signal, throw: false }) as Promise<
        SafeResultOf<TMethod>
      >,
  });
