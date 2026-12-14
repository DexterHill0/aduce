import { expectTypeOf, test } from 'vitest';

import type { HeadersFor } from '../fetch/negotiation';
import { type GuardedHeaderFields, HttpHeader } from './headers';

test('request headers refuse Content-Type and Accept in each common casing', () => {
  expectTypeOf<{ [HttpHeader.ContentType]: string }>().not.toExtend<HeadersFor<false>>();
  expectTypeOf<{ 'Content-Type': string }>().not.toExtend<HeadersFor<false>>();
  expectTypeOf<{ 'CONTENT-TYPE': string }>().not.toExtend<HeadersFor<false>>();
  expectTypeOf<{ [HttpHeader.Accept]: string }>().not.toExtend<HeadersFor<false>>();
  expectTypeOf<{ Accept: string }>().not.toExtend<HeadersFor<false>>();
  expectTypeOf<{
    [HttpHeader.Authorization]: string;
    [HttpHeader.RequestId]: string;
  }>().toExtend<HeadersFor<false>>();
});

test('request headers refuse a Headers instance, which passthrough accepts', () => {
  expectTypeOf<Headers>().not.toExtend<HeadersFor<false>>();
  expectTypeOf<Headers>().toExtend<HeadersFor<true>>();
  expectTypeOf<{ 'Content-Type': string }>().toExtend<HeadersFor<true>>();
});

test('a guarded field covers the exact, lower, title and upper casings only', () => {
  expectTypeOf<keyof GuardedHeaderFields<{ [HttpHeader.ContentType]: 'refused' }>>().toEqualTypeOf<
    'content-type' | 'Content-Type' | 'CONTENT-TYPE'
  >();
});
