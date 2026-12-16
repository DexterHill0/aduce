import type { AduceError, AnyRoute, RequestEnvelope, RouteErrorDetails } from '@aduce/aduce';

export type AnyRouteMethod = {
  (options: never): Promise<RequestEnvelope>;
  readonly route: AnyRoute;
};

export type RouteOf<TMethod extends AnyRouteMethod> = TMethod['route'];

export type OptionsOf<TMethod extends AnyRouteMethod> = Parameters<TMethod>[0];

/**
 * The decoded body a route call resolves to. Since react-query already returns an object with
 * `data`, `error`, etc, we extract `data` out of our evelope so that it's not wrapped twice.
 */
export type DataOf<TMethod extends AnyRouteMethod> = Awaited<ReturnType<TMethod>>['data'];

/**
 * What a failed call to this route rejects with. The route declares its own `error` schema, so the
 * details are typed without the caller naming them.
 */
export type ErrorOf<TMethod extends AnyRouteMethod> = AduceError<
  RouteErrorDetails<RouteOf<TMethod>>
>;
