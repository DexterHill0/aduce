import type { AnyRoute } from '@aduce/aduce';

export type RouteQueryKey = readonly [
  method: string,
  path: string,
  params?: unknown,
  query?: unknown,
];

export type RouteKeyScope = {
  readonly params?: Record<string, string> | undefined;
  readonly query?: unknown;
};

export const routeKey = (route: AnyRoute, scope?: RouteKeyScope): RouteQueryKey => {
  if (scope?.query !== undefined) {
    return [route.method, route.path, scope.params ?? null, scope.query];
  }

  if (scope?.params !== undefined) {
    return [route.method, route.path, scope.params];
  }

  return [route.method, route.path];
};
