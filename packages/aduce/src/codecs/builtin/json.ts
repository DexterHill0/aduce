import { defineCodec } from '@/codecs/define';
import { ContentType } from '@/constants';

export type JsonValue =
  string | number | boolean | null | readonly JsonValue[] | { readonly [key: string]: JsonValue };

export const jsonCodec = defineCodec({
  id: 'aduce:core/json-codec',
  name: 'JSON codec',
  description: 'Aduce built-in codec for all JSON mime types, including structured suffixes.',
  mimeTypes: [ContentType.Json, 'application/*+json'],
  serialize: (body: JsonValue) => JSON.stringify(body),
  deserialize: async (response) => {
    const text = await response.text();

    if (!text) {
      return null;
    }

    return JSON.parse(text) as JsonValue;
  },
});
