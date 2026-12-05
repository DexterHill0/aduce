import type { AduceError, AnyRoute, RouteErrorDetails } from '@aduce/aduce';

export type AnyRouteMethod = {
  (options: never): Promise<unknown>;
  readonly route: AnyRoute;
};

export type RouteOf<TMethod extends AnyRouteMethod> = TMethod['route'];

export type OptionsOf<TMethod extends AnyRouteMethod> = Parameters<TMethod>[0];

export type ResultOf<TMethod extends AnyRouteMethod> = Awaited<ReturnType<TMethod>>;

/**
 * What a failed call to this route rejects with. The route declares its own `error` schema, so the
 * details are typed without the caller naming them.
 */
export type ErrorOf<TMethod extends AnyRouteMethod> = AduceError<
  RouteErrorDetails<RouteOf<TMethod>>
>;
