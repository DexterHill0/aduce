import { ContentType, defineRoute, HttpHeader, HttpMethod, type ShownError } from '@aduce/aduce';
import type {
  BodySchemaIsIncompatibleWithCodec,
  ResponseSchemaIsIncompatibleWithCodec,
} from '@aduce/aduce/internal';
import { expectTypeOf, test } from 'vitest';
import { z } from 'zod';
import type { HandlerResponse, RouteResponseIsNotEmpty } from './body';
import type { HandlerArgs, HandlerResult, RouteCodecsRefusal } from './handler';
import type { EmptyResponse } from './representation';

const report = defineRoute({
  method: HttpMethod.Get,
  path: '/report/:id',
  produces: [ContentType.Json, ContentType.Csv],
});

const item = defineRoute({
  method: HttpMethod.Get,
  path: '/item',
  produces: [ContentType.Json, ContentType.OctetStream],
  schemas: { response: z.object({ id: z.string() }) },
});

declare const response: HandlerResponse<typeof report>;

test('as types the body by the mime it names', () => {
  response.as(ContentType.Csv, 'a,b');
  // @ts-expect-error
  response.as(ContentType.Csv, { a: 1 });
  // @ts-expect-error
  response.as(ContentType.Xml, '<a/>');
});

test('a handler may not set Content-Type', () => {
  response.headers.set(HttpHeader.CacheControl, 'no-store');
  // @ts-expect-error
  response.headers.set(HttpHeader.ContentType, ContentType.Csv);
});

test('empty is refused where the response schema needs a body', () => {
  expectTypeOf(response.empty).toEqualTypeOf<() => EmptyResponse>();
  expectTypeOf<HandlerResponse<typeof item>['empty']>().toEqualTypeOf<
    ShownError<RouteResponseIsNotEmpty>
  >();
  expectTypeOf<EmptyResponse>().not.toExtend<HandlerResult<typeof item>>();
});

test('a handler must name what it returns', () => {
  expectTypeOf<{ id: string }>().not.toExtend<HandlerResult<typeof item>>();
});

test('a handler is told its params and the accepted mime', () => {
  expectTypeOf<HandlerArgs<typeof report>['params']>().toEqualTypeOf<{ readonly id: string }>();
  expectTypeOf<HandlerArgs<typeof report>['accept']>().toEqualTypeOf<
    typeof ContentType.Json | typeof ContentType.Csv
  >();
});

test('codecs are refused only when no produced mime can carry the response', () => {
  const binaryOnly = defineRoute({
    method: HttpMethod.Get,
    path: '/item',
    produces: [ContentType.OctetStream],
    schemas: { response: z.object({ id: z.string() }) },
  });

  expectTypeOf<RouteCodecsRefusal<typeof item, []>>().toBeNever();
  expectTypeOf<RouteCodecsRefusal<typeof binaryOnly, []>>().toEqualTypeOf<
    ResponseSchemaIsIncompatibleWithCodec<typeof ContentType.OctetStream>
  >();
});

test('codecs are refused when consumes cannot carry the body', () => {
  const upload = defineRoute({
    method: HttpMethod.Post,
    path: '/upload',
    consumes: ContentType.Text,
    schemas: { body: z.object({ id: z.string() }) },
  });

  expectTypeOf<RouteCodecsRefusal<typeof upload, []>>().toEqualTypeOf<
    BodySchemaIsIncompatibleWithCodec<typeof ContentType.Text>
  >();
});
