import type { CompileError, PassthroughRoute, ShownError } from '@aduce/aduce';

export type PassthroughRouteCannotBeCached =
  CompileError<'A passthrough route resolves to a `Response`, so it cannot be cached. Call the route directly instead.'>;

export type CacheableRoute<TRoute> = TRoute extends PassthroughRoute
  ? ShownError<PassthroughRouteCannotBeCached>
  : unknown;
