import { defineParamsSerializer } from '@/serializers/define';

export const defaultParamsSerializer = defineParamsSerializer({
  id: 'aduce:core/param-serializer',
  name: 'URL path param serializer',
  description: 'Default path param serializer, substituting ":name" segments.',
  encode: (path: string, params: Record<string, string>) => {
    let result = path;

    for (const [key, value] of Object.entries(params)) {
      result = result.replace(`:${key}`, encodeURIComponent(value));
    }

    return result;
  },
});

export type DefaultParamsSerializer = typeof defaultParamsSerializer;
