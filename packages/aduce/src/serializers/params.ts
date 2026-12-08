import { defineParamsSerializer } from './define';

const encodeValue = (value: string | readonly string[]): string =>
  Array.isArray(value)
    ? // Encode each value, then join them. Joining first then encoding would encode the `/` and break the path.
      value.map((segment) => encodeURIComponent(segment)).join('/')
    : encodeURIComponent(value as string);

export const defaultParamsSerializer = defineParamsSerializer({
  id: 'aduce:core/param-serializer',
  name: 'URL path param serializer',
  description: 'Default path param serializer, substituting ":name" and ":name*" segments.',
  encode: (path: string, params: Record<string, string | readonly string[]>) => {
    // Longest name first, so replacing `:a` does not accidentally replace the start of `:ab`.
    const entries = Object.entries(params).sort(([a], [b]) => b.length - a.length);

    for (const [key, value] of entries) {
      // Try the catch-all shape first, or `:a` would match the start of `:a*` and leave `*` in the URL.
      path = path.includes(`:${key}*`)
        ? path.replace(`:${key}*`, encodeValue(value))
        : path.replace(`:${key}`, encodeValue(value));
    }

    return path;
  },
});

export type DefaultParamsSerializer = typeof defaultParamsSerializer;
