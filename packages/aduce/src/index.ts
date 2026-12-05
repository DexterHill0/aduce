export { fetch } from './fetch/impl';
export type { AduceFetchFunction, AduceFetchOptions, AduceFetchRawFunction } from './fetch/impl';

export { executeRequest } from './fetch/request';
export type { RequestEnvelope, ThrowFalseResult } from './fetch/request';

export { mergeHeaders } from './fetch/headers';

export { AduceError, normalizeError } from './fetch/errors';
export { AduceErrorKind } from './fetch/errors';
export type { AduceErrorKinds, AduceErrorOptions, CompileError } from './fetch/errors';

export type {
  ErrorContext,
  RequestContext,
  ResponseContext,
  SuccessContext,
} from './fetch/context';

export type {
  AduceOptions,
  AduceRequestInit,
  AduceSchemas,
  ContentNegotiation,
  InferBody,
  InferResponse,
  InferErrorDetails,
  CommonHeaders,
  CustomHeaders,
  FetchEsque,
} from './fetch/options';

export type {
  BodySchemaIsIncompatibleWithCodec,
  CodecRoles,
  InferBodyFromSchema,
  InferRequestBody,
  InferResponseBody,
  InstalledCodecs,
  MimesIncompatibleWithSchema,
  NoMatchingCodecFoundForMime,
  ResponseSchemaIsIncompatibleWithCodec,
  FindCodecByMime as ResolveCodec,
} from './codecs/resolve';

export { BODYLESS_METHOD, HttpMethod, isBodylessMethod } from './fetch/method';
export type { BodylessMethods, HttpMethods, IsBodylessMethod } from './fetch/method';
export type { BuildUrlOptions } from './fetch/url';

export {
  BODYLESS_STATUS,
  HttpStatus,
  ContentType,
  DEFAULT_CONTENT_TYPE,
  DEFAULT_CONSUMES,
  DEFAULT_PRODUCES,
  HttpHeader,
} from './constants';
export type {
  BodylessStatuses,
  ContentTypes,
  DefaultContentType,
  HttpHeaders,
  HttpStatuses,
} from './constants';

export type { InferSchema, StandardSchemaV1 } from './standard-schema';
export { shape, voidSchema } from './standard-schema';

export { defineRoute, definePath } from './routes/define';
export type {
  AnyRoute,
  PassthroughRoute,
  PathOperation,
  RouteBodyNotAllowedForMethod,
  RouteConsumes,
  RouteProduces,
  RouteShape,
  RoutesForPath,
  SchemaRoute,
} from './routes/define';

export { createClient } from './routes/client';
export type {
  CallOptions,
  Client,
  ClientConfig,
  ClientOptions,
  ClientResult,
  RouteMethod,
} from './routes/client';

export { defineCodec } from './codecs/define';
export type { CodecBrand } from './codecs/define';

export type {
  AnyCodec,
  AnyCodecShape,
  Codec,
  CodecSerializeContext,
  CodecShape,
  CodecSource,
  InferCodecSerialize as InferCodecBody,
  InferCodecDeserialize as InferCodecData,
} from './codecs/types';

export { findCodecForMime, getMimeType } from './codecs/match';
export { describeMimeMatcher, isMimePattern, mimePatternMatches, parseMime } from './codecs/mime';
export type {
  IsWidenedMatcher,
  LiteralMimeMatchers,
  MimeMatcher,
  MimeMatchersMustBeLiteral,
  MimePattern,
  MimeSubtypeMatcher,
  MimeSubtypeWildcard,
  MimeTypeMatcher,
  MimeTypeWildcard,
  ParsedMime,
} from './codecs/mime';

export { DEFAULT_CODECS } from './codecs/builtin/defaults';
export type { DefaultCodecs } from './codecs/builtin/defaults';
export { blobCodec } from './codecs/builtin/blob';
export { passthroughCodec } from './codecs/builtin/passthrough';
export { formUrlEncodedCodec } from './codecs/builtin/form-urlencoded';
export { jsonCodec } from './codecs/builtin/json';
export type { JsonValue } from './codecs/builtin/json';
export { multipartFormDataCodec } from './codecs/builtin/multipart';
export { textCodec } from './codecs/builtin/text';

export type {
  AnyParamsSerializer,
  AnyQuerySerializer,
  InferPathParams,
  InferQuerySerializerInput,
  InferQuerySerializerOutput,
  ParamsOption,
  ParamsSerializer,
  QuerySerializer,
  QuerySerializerShape,
  Serializers,
} from './serializers/types';
export { defineParamsSerializer, defineQuerySerializer } from './serializers/define';
export type { ParamsSerializerBrand, QuerySerializerBrand } from './serializers/define';
export { defaultQuerySerializer } from './serializers/query';
export type { DefaultQuerySerializer, QueryPrimitive, QueryRecord } from './serializers/query';
export { defaultParamsSerializer } from './serializers/params';
export type { DefaultParamsSerializer } from './serializers/params';

export { definePlugin } from './plugins/define';
export type { DefinePluginOptions, PluginBrand } from './plugins/define';

export type {
  AducePlugin,
  AducePluginShape,
  FetchHooks,
  InferPluginOptions,
} from './plugins/types';

export type { Brand } from './utils/brand';

export { describeCodec, describeConfig, describePlugin, describeSerializers } from './describe';
