import type { UseMutationOptions } from '@tanstack/react-query';
import { mutationOptions } from '@tanstack/react-query';

import type { AnyRouteMethod, DataOf, ErrorOf, OptionsOf } from './client';
import { routeKey } from './keys';

export type RouteMutationOverrides<
  TMethod extends AnyRouteMethod,
  TError = ErrorOf<TMethod>,
> = Omit<
  UseMutationOptions<DataOf<TMethod>, TError, OptionsOf<TMethod>>,
  'mutationKey' | 'mutationFn'
>;

export const createRouteMutationOptions = <
  const TMethod extends AnyRouteMethod,
  TError = ErrorOf<TMethod>,
>(
  method: TMethod,
  overrides?: RouteMutationOverrides<TMethod, TError>,
) =>
  mutationOptions<DataOf<TMethod>, TError, OptionsOf<TMethod>>({
    ...overrides,
    mutationKey: routeKey(method.route),
    mutationFn: async (variables) => (await method(variables)).data as DataOf<TMethod>,
  });
