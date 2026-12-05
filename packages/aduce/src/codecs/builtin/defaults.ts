import { blobCodec } from './blob';
import { formUrlEncodedCodec } from './form-urlencoded';
import { jsonCodec } from './json';
import { multipartFormDataCodec } from './multipart';
import { textCodec } from './text';

export const DEFAULT_CODECS = [
  jsonCodec,
  textCodec,
  formUrlEncodedCodec,
  multipartFormDataCodec,
  blobCodec,
] as const;

export type DefaultCodecs = typeof DEFAULT_CODECS;
