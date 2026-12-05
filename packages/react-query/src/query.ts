import type { AduceError } from '@aduce/aduce';
import type { UseQueryOptions } from '@tanstack/react-query';
import { queryOptions } from '@tanstack/react-query';

import type { AnyRouteMethod, OptionsOf, ResultOf, RouteOf } from './client';
import type { CacheableRoute } from './errors';
import type { RouteQueryKey } from './keys';
import { routeKey } from './keys';

export type RouteQueryOverrides<TMethod extends AnyRouteMethod, TError = AduceError> = Omit<
  UseQueryOptions<ResultOf<TMethod>, TError, ResultOf<TMethod>, RouteQueryKey>,
  'queryKey' | 'queryFn'
>;

export const createRouteQueryOptions = <const TMethod extends AnyRouteMethod, TError = AduceError>(
  method: TMethod & CacheableRoute<RouteOf<TMethod>>,
  options: OptionsOf<TMethod>,
  overrides?: RouteQueryOverrides<TMethod, TError>,
) =>
  queryOptions<ResultOf<TMethod>, TError, ResultOf<TMethod>, RouteQueryKey>({
    ...overrides,
    queryKey: routeKey(method.route, options),
    queryFn: ({ signal }) => {
      const call = method as TMethod;
      const withSignal = { ...(options as object), signal } as OptionsOf<TMethod>;

      return call(withSignal) as Promise<ResultOf<TMethod>>;
    },
  });
