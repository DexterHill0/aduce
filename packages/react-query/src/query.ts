import type { UseQueryOptions, UseSuspenseQueryOptions } from '@tanstack/react-query';
import { queryOptions } from '@tanstack/react-query';

import type { AnyRouteMethod, DataOf, ErrorOf, OptionsOf, RouteOf } from './client';
import type { CacheableRoute } from './errors';
import type { RouteQueryKey } from './keys';
import { routeKey } from './keys';

/**
 * A query's own options, minus the two this package adds from the route.
 */
type Overrides<TOptions> = Omit<TOptions, 'queryKey' | 'queryFn'>;

export type RouteQueryOverrides<
  TMethod extends AnyRouteMethod,
  TError = ErrorOf<TMethod>,
> = Overrides<UseQueryOptions<DataOf<TMethod>, TError, DataOf<TMethod>, RouteQueryKey>>;

export type RouteSuspenseQueryOverrides<
  TMethod extends AnyRouteMethod,
  TError = ErrorOf<TMethod>,
> = Overrides<UseSuspenseQueryOptions<DataOf<TMethod>, TError, DataOf<TMethod>, RouteQueryKey>>;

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
  queryOptions<DataOf<TMethod>, TError, DataOf<TMethod>, RouteQueryKey>({
    ...overrides,
    queryKey: routeKey(method.route, options),
    queryFn: async ({ signal }) =>
      (await callWith(method as TMethod, options, { signal })).data as DataOf<TMethod>,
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
