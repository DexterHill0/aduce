import type { AnyCodec } from './codecs/types';
import type { RequestOptions } from './fetch/options';
import type { FetchPlugin } from './plugins/types';

type Meta = { readonly id: string; readonly name: string; readonly description?: string };

const indentLines = (text: string, spaces: number): string => {
  const prefix = ' '.repeat(spaces);

  return text
    .split('\n')
    .map((line) => `${prefix}${line}`)
    .join('\n');
};

const describeObject = <T extends Meta>(object: T): string => {
  const { id, name, description } = object;
  const header = `${name} (${id})`;

  if (!description) {
    return header;
  }

  const descriptionLine = indentLines(`- Description: ${description}`, 2);

  return `${header}\n${descriptionLine}`;
};

export const describeCodec = (codec: AnyCodec): string => describeObject(codec);

const describeOneSerializer = (
  label: 'Params' | 'Query',
  serializer: Meta,
  index: number,
): string => {
  const [firstLine, ...rest] = describeObject(serializer).split('\n');

  return [`${index}. ${label}: ${firstLine}`, ...rest].join('\n');
};

export const describeSerializers = (config: RequestOptions): string => {
  const parts: string[] = [];

  if (config.serializers?.query) {
    parts.push(describeOneSerializer('Query', config.serializers.query, 1));
  }

  if (config.serializers?.params) {
    parts.push(describeOneSerializer('Params', config.serializers.params, 2));
  }

  return parts.join('\n');
};

export const describePlugin = (plugin: FetchPlugin): string => {
  const header = [`* ${plugin.name} (${plugin.id})`];

  if (plugin.version) {
    header.push(indentLines(`- Version: ${plugin.version}`, 2));
  }

  if (plugin.description) {
    header.push(indentLines(`- Description: ${plugin.description}`, 2));
  }

  const sections = [header.join('\n')];

  return sections.join('\n');
};

export const describeConfig = (config: RequestOptions): string => {
  const sections = ['* Config:'];

  if (config.baseUrl) {
    sections.push(indentLines(`- Base URL: ${config.baseUrl}`, 2));
  }

  if (!config.passthrough && config.schemas?.error) {
    sections.push(indentLines('- Error schema: set', 2));
  }

  if (config.codecs && config.codecs.length > 0) {
    const codecList = config.codecs
      .map((codec, index) => indentLines(`${index + 1}. ${describeCodec(codec)}`, 4))
      .join('\n');

    sections.push(indentLines('* Additional codecs:', 2), codecList);
  }

  const serializers = describeSerializers(config);

  if (serializers) {
    sections.push(indentLines('* Overridden serializers:', 2), indentLines(serializers, 4));
  }

  if (config.plugins && config.plugins.length > 0) {
    const pluginList = config.plugins
      .map((plugin) => indentLines(describePlugin(plugin), 4))
      .join('\n');

    sections.push(indentLines('* Installed plugins:', 2), pluginList);
  }

  return sections.join('\n');
};
