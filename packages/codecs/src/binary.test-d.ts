import type { MimeMatchersMustBeLiteral } from '@aduce/aduce';
import { expectTypeOf, test } from 'vitest';

import { defineBinaryCodec } from './binary';

declare const mimeType: string;

const pdf = 'application/pdf';

test('a codec factory resolves the widening check at its call site', () => {
  expectTypeOf(defineBinaryCodec('pdf', pdf)).not.toEqualTypeOf<MimeMatchersMustBeLiteral>();
  expectTypeOf(defineBinaryCodec('any', mimeType)).toEqualTypeOf<MimeMatchersMustBeLiteral>();
});
