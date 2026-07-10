import { defineQuerySerializer } from '@/serializers/define';
import type { QueryPrimitive } from '@/serializers/types';

export const defaultQuerySerializer = defineQuerySerializer({
  id: 'aduce:core/query-serializer',
  name: 'Query param serializer',
  description:
    'Default query serializer, using URLSearchParams. Serializes arrays as repeated key-value pairs.',
  encode: (
    query: Record<string, QueryPrimitive | readonly QueryPrimitive[] | null | undefined>,
  ) => {
    const params = new URLSearchParams();

    for (const [key, value] of Object.entries(query)) {
      if (value === null || value === undefined) {
        continue;
      }

      if (Array.isArray(value)) {
        for (const item of value as readonly QueryPrimitive[]) {
          params.append(key, String(item));
        }

        continue;
      }

      params.append(key, String(value));
    }

    return params.toString();
  },
});

export type DefaultQuerySerializer = typeof defaultQuerySerializer;
