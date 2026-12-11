import { expect, test } from 'vitest';

import { defaultParamsSerializer } from './params';
import { defaultQuerySerializer } from './query';

test.for([
  { path: '/items/:id', params: { id: 'a/b' }, expected: '/items/a%2Fb' },
  { path: '/files/:path*', params: { path: ['a b', 'c'] }, expected: '/files/a%20b/c' },
  { path: '/:a/:ab', params: { a: '1', ab: '2' }, expected: '/1/2' },
])('substitutes the params of $path', ({ path, params, expected }) => {
  expect(defaultParamsSerializer.encode(path, params)).toBe(expected);
});

test('round trips a query, keeping repeated keys as arrays and dropping empty values', () => {
  const encoded = defaultQuerySerializer.encode({ tag: ['a', 'b'], page: 2, skip: null });

  expect(encoded).toBe('tag=a&tag=b&page=2');
  expect(defaultQuerySerializer.decode(new URLSearchParams(encoded))).toEqual({
    tag: ['a', 'b'],
    page: '2',
  });
});
