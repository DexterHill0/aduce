import { blobCodec } from '@/codecs/builtin/blob';
import { formUrlEncodedCodec } from '@/codecs/builtin/form-urlencoded';
import { jsonCodec } from '@/codecs/builtin/json';
import { multipartFormDataCodec } from '@/codecs/builtin/multipart';
import { textCodec } from '@/codecs/builtin/text';

export const DEFAULT_CODECS = [
  jsonCodec,
  textCodec,
  formUrlEncodedCodec,
  multipartFormDataCodec,
  blobCodec,
] as const;

export type DefaultCodecs = typeof DEFAULT_CODECS;
