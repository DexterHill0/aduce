import type {
  ErrorContext,
  RequestContext,
  ResponseContext,
  SuccessContext,
} from '@/fetch/context';
import type { AduceOptions } from '@/fetch/options';
import type { PluginBrand } from '@/plugins/define';
import type { Brand } from '@/utils/brand';
import type { ElementType, EmptyObject, UnionToIntersection } from '@/utils/types';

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

export type AducePluginShape<TExtraOptions extends object = EmptyObject> = {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly version?: string;
  readonly hooks?: FetchHooks;
  /**
   * Unlike better-fetch, `init` doesn't take a URL as it isnt resolved into a real URL yet
   * (i.e. it may be missing the base path, replaced path params, etc) so there is nothing
   * meaningful to do with it. Plugins that need to change the request's URL
   * (proxying, host swapping, and so on) should use hooks.onRequest instead, which runs
   * after the URL is fully resolved and has no ambiguity about what wins.
   */
  readonly init?: (
    options?: AduceOptions & TExtraOptions,
  ) => AduceOptions | Promise<AduceOptions | void> | void;
};

export type AducePlugin<TExtraOptions extends object = EmptyObject> = Brand<
  PluginBrand,
  AducePluginShape<TExtraOptions>
>;

type MergedPluginExtraOptions<TPlugins extends readonly AducePlugin[]> = UnionToIntersection<
  ElementType<TPlugins> extends AducePlugin<infer TExtraOptions> ? TExtraOptions : never
>;

export type InferPluginOptions<TPlugins extends readonly AducePlugin[]> =
  MergedPluginExtraOptions<TPlugins> extends infer TResult
    ? TResult extends object
      ? TResult
      : EmptyObject
    : EmptyObject;
