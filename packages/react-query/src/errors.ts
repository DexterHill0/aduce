import type { CompileError, PassthroughRoute } from '@aduce/aduce';

export type PassthroughRouteCannotBeCached =
  CompileError<'A passthrough route resolves to a `Response`, so it cannot be cached. Call the route directly instead.'>;

export type CacheableRoute<TRoute> = TRoute extends PassthroughRoute
  ? PassthroughRouteCannotBeCached
  : unknown;
