import { ContentType } from '../../constants';
import { defineCodec } from '../define';

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

export const jsonCodec = defineCodec({
  id: 'aduce:core/json-codec',
  name: 'JSON codec',
  description: 'Aduce built-in codec for all JSON mime types, including structured suffixes.',
  mimeTypes: [
    ContentType.Json,
    { type: 'application', subtype: { wildcard: true, suffix: 'json' } },
  ],
  serialize: (body: JsonValue) => JSON.stringify(body),
  deserialize: async (source) => {
    const text = await source.text();

    if (!text) {
      return null;
    }

    return JSON.parse(text) as JsonValue;
  },
});
