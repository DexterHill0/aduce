import { expect, test } from 'vitest';

import { toRequestTarget, urlFor } from './url';

const origin = 'https://api.test';
const otherOrigin = 'https://other.test';

test.for([
  { path: '/items', baseUrl: `${origin}/v1`, expected: `${origin}/v1/items` },
  { path: 'items', baseUrl: `${origin}/v1/`, expected: `${origin}/v1/items` },
  { path: `${otherOrigin}/items`, baseUrl: origin, expected: `${otherOrigin}/items` },
  { path: '/items', baseUrl: '/api', expected: '/api/items' },
  { path: '/items', baseUrl: undefined, expected: '/items' },
])('joins $path onto $baseUrl', ({ path, baseUrl, expected }) => {
  expect(toRequestTarget(urlFor(path, baseUrl ? { baseUrl } : {}))).toBe(expected);
});

test('appends the encoded query to one already in the path', () => {
  const url = urlFor('/items?sort=asc', { query: { tag: ['a', 'b'], skip: null } });

  expect(toRequestTarget(url)).toBe('/items?sort=asc&tag=a&tag=b');
});
