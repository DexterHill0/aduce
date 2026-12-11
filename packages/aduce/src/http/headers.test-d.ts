import { expectTypeOf, test } from 'vitest';

import { ContentType, type GuardedHeaders, type HeadersFor, HttpHeader } from '../index';

declare const guarded: GuardedHeaders<{ [HttpHeader.ContentType]: 'refused' }>;
declare const name: string;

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

test('a guarded Headers refuses a guarded name in any casing', () => {
  guarded.set(HttpHeader.RequestId, '1');
  guarded.set(name, '1');
  // @ts-expect-error
  guarded.set('cOnTeNt-TyPe', ContentType.Csv);
  // @ts-expect-error
  guarded.append('Content-Type', ContentType.Csv);
});
