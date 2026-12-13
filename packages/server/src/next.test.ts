import { ContentType, defineRoute, HttpMethod } from '@aduce/aduce';
import { expect, test } from 'vitest';

import { createRouteHandlers } from './next';

const { routeHandler } = createRouteHandlers({
  toErrorResponse: (error) => ({ status: error.status, body: error }),
});

test('exports the handler under its method, flattening Next params', async () => {
  const { GET } = routeHandler(
    defineRoute({ method: HttpMethod.Get, path: '/files/:bucket/:path*' }),
    async ({ params, response }) => response.as(ContentType.Json, params),
  );

  const response = await GET(new Request('https://api.test/files/a/b/c'), {
    params: Promise.resolve({ bucket: 'a', path: ['b', 'c'], unused: undefined }),
  });

  await expect(response.json()).resolves.toEqual({ bucket: 'a', path: 'b/c' });
});
