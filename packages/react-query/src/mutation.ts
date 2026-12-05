import type { AduceError } from '@aduce/aduce';
import type { UseMutationOptions } from '@tanstack/react-query';
import { mutationOptions } from '@tanstack/react-query';

import type { AnyRouteMethod, OptionsOf, ResultOf } from './client';
import { routeKey } from './keys';

export type RouteMutationOverrides<TMethod extends AnyRouteMethod, TError = AduceError> = Omit<
  UseMutationOptions<ResultOf<TMethod>, TError, OptionsOf<TMethod>>,
  'mutationKey' | 'mutationFn'
>;

export const createRouteMutationOptions = <
  const TMethod extends AnyRouteMethod,
  TError = AduceError,
>(
  method: TMethod,
  overrides?: RouteMutationOverrides<TMethod, TError>,
) =>
  mutationOptions<ResultOf<TMethod>, TError, OptionsOf<TMethod>>({
    ...overrides,
    mutationKey: routeKey(method.route),
    mutationFn: (variables) => method(variables) as Promise<ResultOf<TMethod>>,
  });
