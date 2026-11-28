import { defineQuerySerializer } from '@/serializers/define';

export type QueryPrimitive = string | number | boolean;

export type QueryRecord = Record<
  string,
  QueryPrimitive | readonly QueryPrimitive[] | null | undefined
>;

export const defaultQuerySerializer = defineQuerySerializer({
  id: 'aduce:core/query-serializer',
  name: 'Query param serializer',
  description:
    'Default query serializer, using URLSearchParams. Serializes arrays as repeated key-value pairs.',
  encode: (query: QueryRecord) => {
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
  decode: (searchParams: URLSearchParams): QueryRecord => {
    const decoded: Record<string, string | readonly string[] | undefined> = {};

    // Simplying turning `searchParams` into an object would mean repeated keys (arrays)
    // get converted into a single string of the last value in the list, so instead
    // we use `getAll`.
    for (const key of new Set(searchParams.keys())) {
      const values = searchParams.getAll(key);

      // Values always stay strings otherwise we would be guessing what type the user wants,
      // and they can use a schema to control that instead.
      decoded[key] = values.length > 1 ? values : values[0];
    }

    return decoded;
  },
});

export type DefaultQuerySerializer = typeof defaultQuerySerializer;
