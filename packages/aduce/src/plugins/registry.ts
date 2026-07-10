import { AduceErrorKind, toAduceError } from '@/fetch/errors';
import type { AduceOptions } from '@/fetch/options';
import type { OnErrorHook, OnRequestHook, OnResponseHook, OnSuccessHook } from '@/plugins/types';
import type { Mutable } from '@/utils/types';

export type MergedHook<T> = readonly (T | undefined)[];

export type InitializedHooks = {
  readonly onRequest: MergedHook<OnRequestHook>;
  readonly onResponse: MergedHook<OnResponseHook>;
  readonly onSuccess: MergedHook<OnSuccessHook>;
  readonly onError: MergedHook<OnErrorHook>;
};

export type InitializedPlugins = {
  readonly options: AduceOptions;
  readonly hooks: InitializedHooks;
};

export const initializePlugins = async (options: AduceOptions): Promise<InitializedPlugins> => {
  let currentOptions = options;

  const hooks: {
    onRequest: Mutable<MergedHook<OnRequestHook>>;
    onResponse: Mutable<MergedHook<OnResponseHook>>;
    onSuccess: Mutable<MergedHook<OnSuccessHook>>;
    onError: Mutable<MergedHook<OnErrorHook>>;
  } = {
    onRequest: [],
    onResponse: [],
    onSuccess: [],
    onError: [],
  };

  for (const plugin of options.plugins ?? []) {
    if (plugin.init) {
      try {
        const result = await plugin.init(currentOptions);

        currentOptions = result ?? currentOptions;
      } catch (cause) {
        throw toAduceError(
          cause,
          AduceErrorKind.Plugin,
          `Plugin "${plugin.id}" threw during init.`,
        );
      }
    }

    hooks.onRequest.push(plugin.hooks?.onRequest);
    hooks.onResponse.push(plugin.hooks?.onResponse);
    hooks.onSuccess.push(plugin.hooks?.onSuccess);
    hooks.onError.push(plugin.hooks?.onError);
  }

  return { options: currentOptions, hooks };
};
