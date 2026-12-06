import type { RequestOptions } from '../fetch/options';
import type { Brand } from '../utils/brand';
import type { ElementType, EmptyObject, UnionToIntersection } from '../utils/types';
import type { ErrorContext, RequestContext, ResponseContext, SuccessContext } from './context';
import type { PluginBrand } from './define';

export type OnRequestHook = (
  context: RequestContext,
) => Promise<RequestContext | void> | RequestContext | void;

export type OnResponseHook = (
  context: ResponseContext,
) => Promise<Response | ResponseContext | void> | Response | ResponseContext | void;

export type OnSuccessHook<TRes = unknown> = (context: SuccessContext<TRes>) => Promise<void> | void;

export type OnErrorHook = (context: ErrorContext) => Promise<void> | void;

export type FetchHooks<TRes = unknown> = {
  readonly onRequest?: OnRequestHook;
  readonly onResponse?: OnResponseHook;
  readonly onSuccess?: OnSuccessHook<TRes>;
  readonly onError?: OnErrorHook;
  readonly hookOptions?: {
    readonly cloneResponse?: boolean;
  };
};

export type FetchPluginShape<TExtraOptions extends object = EmptyObject> = {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly version?: string;
  readonly hooks?: FetchHooks;
  /**
   * Unlike better-fetch, `init` doesn't take a URL as it isnt resolved into a real URL yet
   * (i.e. it may be missing the base path, replaced path params, etc) so there is nothing
   * meaningful to do with it. Plugins that need to change the execute's URL
   * (proxying, host swapping, and so on) should use hooks.onRequest instead, which runs
   * after the URL is fully resolved and has no ambiguity about what wins.
   */
  readonly init?: (
    options?: RequestOptions & TExtraOptions,
  ) => RequestOptions | Promise<RequestOptions | void> | void;
};

export type FetchPlugin<TExtraOptions extends object = EmptyObject> = Brand<
  PluginBrand,
  FetchPluginShape<TExtraOptions>
>;

type MergedPluginExtraOptions<TPlugins extends readonly FetchPlugin[]> = UnionToIntersection<
  ElementType<TPlugins> extends FetchPlugin<infer TExtraOptions> ? TExtraOptions : never
>;

export type InferPluginOptions<TPlugins extends readonly FetchPlugin[]> =
  MergedPluginExtraOptions<TPlugins> extends infer TResult
    ? TResult extends object
      ? TResult
      : EmptyObject
    : EmptyObject;
