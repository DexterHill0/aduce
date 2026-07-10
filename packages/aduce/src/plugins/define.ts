import type { AducePluginShape } from '@/plugins/types';
import type { Brand } from '@/utils/brand';
import type { EmptyObject, Prettify } from '@/utils/types';

export type PluginBrand = 'aduce:plugin/brand';

export type DefinePluginOptions<TExtraOptions extends object = EmptyObject> = Prettify<
  AducePluginShape<TExtraOptions>
>;

export const definePlugin = <
  TExtraOptions extends object = EmptyObject,
  const TPlugin extends DefinePluginOptions<TExtraOptions> = DefinePluginOptions<TExtraOptions>,
>(
  plugin: TPlugin,
): Brand<PluginBrand, TPlugin> => plugin as Brand<PluginBrand, TPlugin>;
