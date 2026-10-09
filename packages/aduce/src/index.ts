export { fetch } from '@/fetch/impl';
export type { AduceFetchFunction, AduceFetchOptions, AduceFetchRawFunction } from '@/fetch/impl';

export { executeRequest } from '@/fetch/request';
export type { RequestEnvelope, ThrowFalseResult } from '@/fetch/request';

export { AduceError, normalizeError } from '@/fetch/errors';
export { AduceErrorKind } from '@/fetch/errors';
export type { AduceErrorKinds, AduceErrorOptions } from '@/fetch/errors';

export type {
  ErrorContext,
  RequestContext,
  ResponseContext,
  SuccessContext,
} from '@/fetch/context';

export { unvalidated, voidSchema } from '@/fetch/options';
export type {
  AduceOptions,
  AduceSchemas,
  InferBody,
  InferErrorDetails,
  CommonHeaders,
  CustomHeaders,
  FetchEsque,
} from '@/fetch/options';

export type {
  BodySchemaIsIncompatibleWithCodec,
  InferBodyFromSchema,
  InferRequestBody,
  InstalledCodecs,
  NoMatchingCodecFoundForMime,
  FindCodecByMime as ResolveCodec,
} from '@/codecs/resolve';

export { HttpMethod } from '@/fetch/method';
export type { HttpMethods } from '@/fetch/method';
export type { BuildUrlOptions } from '@/fetch/url';

export { BODYLESS_STATUS, ContentType, DEFAULT_CONTENT_TYPE, HttpHeader } from '@/constants';
export type { BodylessStatuses, ContentTypes, DefaultContentType, HttpHeaders } from '@/constants';

export type { StandardSchemaV1 } from '@/standard-schema';

export { defineCodec } from '@/codecs/define';
export type {
  CodecBrand,
  CodecDeserializeMustReturnItsSerializeBodyType,
  DefineCodecOptions,
  IsCodecSymmetric,
} from '@/codecs/define';

export type {
  AnyCodec,
  AnyCodecShape,
  Codec,
  CodecSerializeContext,
  CodecShape,
  InferCodecBody,
  InferCodecData,
} from '@/codecs/types';

export { findCodecForMime, getMimeType } from '@/codecs/match';

export { DEFAULT_CODECS } from '@/codecs/builtin/defaults';
export type { DefaultCodecs } from '@/codecs/builtin/defaults';
export { blobCodec } from '@/codecs/builtin/blob';
export { formUrlEncodedCodec } from '@/codecs/builtin/form-urlencoded';
export { jsonCodec } from '@/codecs/builtin/json';
export type { JsonValue } from '@/codecs/builtin/json';
export { multipartFormDataCodec } from '@/codecs/builtin/multipart';
export { textCodec } from '@/codecs/builtin/text';

export type { ParamsSerializer, QuerySerializer } from '@/serializers/types';
export { defaultQuerySerializer } from '@/serializers/query';
export { defaultParamsSerializer } from '@/serializers/params';

export { definePlugin } from '@/plugins/define';
export type { DefinePluginOptions, PluginBrand } from '@/plugins/define';

export type {
  AducePlugin,
  AducePluginShape,
  FetchHooks,
  InferPluginOptions,
} from '@/plugins/types';

export type { Brand } from '@/utils/brand';

export { describeCodec, describeConfig, describePlugin, describeSerializers } from '@/describe';
