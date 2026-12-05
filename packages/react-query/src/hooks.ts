import { useMutation, useQuery, useSuspenseQuery } from '@tanstack/react-query';

import type { AnyRouteMethod, ErrorOf, OptionsOf, RouteOf } from './client';
import type { CacheableRoute } from './errors';
import type { RouteMutationOverrides } from './mutation';
import { createRouteMutationOptions } from './mutation';
import type {
  RouteQueryOverrides,
  RouteSafeQueryOverrides,
  RouteSuspenseQueryOverrides,
} from './query';
import {
  createRouteQueryOptions,
  createRouteSafeQueryOptions,
  createRouteSuspenseQueryOptions,
} from './query';

export const useRouteQuery = <const TMethod extends AnyRouteMethod, TError = ErrorOf<TMethod>>(
  method: TMethod & CacheableRoute<RouteOf<TMethod>>,
  options: OptionsOf<TMethod>,
  overrides?: RouteQueryOverrides<TMethod, TError>,
) => useQuery(createRouteQueryOptions<TMethod, TError>(method, options, overrides));

export const useRouteSuspenseQuery = <
  const TMethod extends AnyRouteMethod,
  TError = ErrorOf<TMethod>,
>(
  method: TMethod & CacheableRoute<RouteOf<TMethod>>,
  options: OptionsOf<TMethod>,
  overrides?: RouteSuspenseQueryOverrides<TMethod, TError>,
) => useSuspenseQuery(createRouteSuspenseQueryOptions<TMethod, TError>(method, options, overrides));

export const useRouteQuerySafe = <const TMethod extends AnyRouteMethod>(
  method: TMethod & CacheableRoute<RouteOf<TMethod>>,
  options: OptionsOf<TMethod>,
  overrides?: RouteSafeQueryOverrides<TMethod>,
) => useQuery(createRouteSafeQueryOptions<TMethod>(method, options, overrides));

export const useRouteMutation = <const TMethod extends AnyRouteMethod, TError = ErrorOf<TMethod>>(
  method: TMethod,
  overrides?: RouteMutationOverrides<TMethod, TError>,
) => useMutation(createRouteMutationOptions<TMethod, TError>(method, overrides));
