import { expectTypeOf, test } from 'vitest';
import { z } from 'zod';
import type { JsonValue } from '../codecs/builtin/json';
import { defineCodec } from '../codecs/define';
import type { MimeTypesMustBeLiteral } from '../codecs/mime';
import type {
  NoMatchingCodecFoundForMime,
  ResponseSchemaIsIncompatibleWithCodec,
} from '../codecs/resolve';
import type { ContentType } from '../http/content-type';
import type { StandardSchemaV1 } from '../standard-schema';
import type { ShownError } from '../utils/compile-error';
import type { InferCallBody, InferResponse, MimeBodiesCannotBeShared } from './schemas';

const blobMime = 'application/x-blob';
const noCodec = 'application/pdf';

const blobCodec = defineCodec({
  id: 'blob',
  name: 'Blob',
  mimeTypes: [blobMime],
  serialize: (body: Blob) => body,
  deserialize: (source) => source.blob(),
});

type Codecs = readonly [typeof blobCodec];
type Json = typeof ContentType.Json;
type Both = Json | typeof blobMime;

const numeric = z.string().transform(Number);

test('one mime keeps its codec body whole', () => {
  expectTypeOf<InferResponse<undefined, 'serialize', Codecs, Json>>().toEqualTypeOf<JsonValue>();
});

test('several mimes union when read, and refuse to be written as one body', () => {
  expectTypeOf<InferResponse<undefined, 'deserialize', Codecs, Both>>().toEqualTypeOf<
    JsonValue | Blob
  >();
  expectTypeOf<InferResponse<undefined, 'serialize', Codecs, Both>>().toEqualTypeOf<
    ShownError<MimeBodiesCannotBeShared<Both>>
  >();
});

test('a schema types the body, by its input when written and its output when read', () => {
  expectTypeOf<InferResponse<typeof numeric, 'serialize', [], Json>>().toEqualTypeOf<string>();
  expectTypeOf<InferResponse<typeof numeric, 'deserialize', [], Json>>().toEqualTypeOf<number>();
});

test('a body schema types the call by its input, as that is what goes on the wire', () => {
  expectTypeOf<InferCallBody<typeof numeric, [], Json>>().toEqualTypeOf<string>();
});

test('refuses a schema a produced codec cannot carry', () => {
  expectTypeOf<InferResponse<StandardSchemaV1<Blob>, 'deserialize', [], Json>>().toEqualTypeOf<
    ShownError<ResponseSchemaIsIncompatibleWithCodec<Json>>
  >();
});

test('refuses a mime no codec declares, and a widened one', () => {
  expectTypeOf<InferResponse<undefined, 'deserialize', [], typeof noCodec>>().toEqualTypeOf<
    ShownError<NoMatchingCodecFoundForMime<typeof noCodec>>
  >();
  expectTypeOf<InferResponse<undefined, 'deserialize', [], string>>().toEqualTypeOf<
    ShownError<MimeTypesMustBeLiteral>
  >();
});
