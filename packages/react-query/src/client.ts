import type { AnyRoute } from '@aduce/aduce';

export type AnyRouteMethod = {
  (options: never): Promise<unknown>;
  readonly route: AnyRoute;
};

export type RouteOf<TMethod extends AnyRouteMethod> = TMethod['route'];

export type OptionsOf<TMethod extends AnyRouteMethod> = Parameters<TMethod>[0];

export type ResultOf<TMethod extends AnyRouteMethod> = Awaited<ReturnType<TMethod>>;
