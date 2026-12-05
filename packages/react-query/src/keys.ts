import type { AnyRoute } from '@aduce/aduce';

export type RouteKeyScope = {
  readonly params?: Record<string, string> | undefined;
  readonly query?: unknown;
  readonly body?: unknown;
};

/**
 * The method and path identify the endpoint and are unique for all routes, so they are the main
 * keys for the cache. Anything else that should adjust the key is optional, such as a body
 * only on a POST request.
 */
export type RouteQueryKey = readonly [method: string, path: string, scope?: RouteKeyScope];

export const routeKey = (route: AnyRoute, scope?: RouteKeyScope): RouteQueryKey => {
  const { params, query, body } = scope ?? {};

  if (params === undefined && query === undefined && body === undefined) {
    return [route.method, route.path];
  }

  return [route.method, route.path, { params, query, body }];
};
