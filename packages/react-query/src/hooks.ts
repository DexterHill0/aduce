import type { AduceError } from '@aduce/aduce';
import { useMutation, useQuery } from '@tanstack/react-query';

import type { AnyRouteMethod, OptionsOf, RouteOf } from './client';
import type { CacheableRoute } from './errors';
import type { RouteMutationOverrides } from './mutation';
import { createRouteMutationOptions } from './mutation';
import type { RouteQueryOverrides } from './query';
import { createRouteQueryOptions } from './query';

export const useRouteQuery = <const TMethod extends AnyRouteMethod, TError = AduceError>(
  method: TMethod & CacheableRoute<RouteOf<TMethod>>,
  options: OptionsOf<TMethod>,
  overrides?: RouteQueryOverrides<TMethod, TError>,
) => useQuery(createRouteQueryOptions<TMethod, TError>(method, options, overrides));

export const useRouteMutation = <const TMethod extends AnyRouteMethod, TError = AduceError>(
  method: TMethod,
  overrides?: RouteMutationOverrides<TMethod, TError>,
) => useMutation(createRouteMutationOptions<TMethod, TError>(method, overrides));
