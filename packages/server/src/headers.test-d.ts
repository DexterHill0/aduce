import { ContentType, HttpHeader } from '@aduce/aduce';
import { test } from 'vitest';

import type { ResponseHeaders } from './headers';

declare const headers: ResponseHeaders;
declare const name: string;

test('response headers refuse Content-Type in any casing, and pass plain strings through', () => {
  headers.set(HttpHeader.RequestId, '1');
  headers.set(name, '1');
  // @ts-expect-error
  headers.set('cOnTeNt-TyPe', ContentType.Csv);
  // @ts-expect-error
  headers.append('Content-Type', ContentType.Csv);
  // @ts-expect-error
  headers.set(HttpHeader.ContentType, ContentType.Csv);
});
