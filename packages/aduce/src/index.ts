export { blobCodec } from './codecs/builtin/blob';
export { DEFAULT_CODECS } from './codecs/builtin/defaults';
export { formUrlEncodedCodec } from './codecs/builtin/form-urlencoded';
export type { JsonValue } from './codecs/builtin/json';
export { jsonCodec } from './codecs/builtin/json';
export { multipartFormDataCodec } from './codecs/builtin/multipart';
export { passthroughCodec } from './codecs/builtin/passthrough';
export { textCodec } from './codecs/builtin/text';

export { defineCodec } from './codecs/define';
export {
  findCodecForMime,
  getMimeType,
} from './codecs/match';
export type {
  HasWidenedMatcher,
  MimeMatcher,
  MimeMatchersMustBeLiteral,
  MimePattern,
} from './codecs/mime';

export type {
  AnyCodec,
  Codec,
  CodecSerializeContext,
  CodecSource,
} from './codecs/types';
export {
  describeCodec,
  describeConfig,
  describePlugin,
  describeSerializers,
} from './describe';
export type {
  AduceErrorKinds,
  AduceErrorOptions,
} from './fetch/errors';
export {
  AduceError,
  AduceErrorKind,
  PluginError,
} from './fetch/errors';
export type {
  CapturedError,
  CaptureEnvelope,
  RequestEnvelope,
} from './fetch/execute';

export type { FetchFunction } from './fetch/fetch';
export { fetch } from './fetch/fetch';
export type {
  CustomHeaders,
  HeadersFor,
} from './fetch/negotiation';
export type {
  CaptureOption,
  FetchEsque,
  RequestInitOptions,
  RequestOptions,
} from './fetch/options';
export type {
  CallResult,
  InferErrorDetails,
  InferResponse,
} from './fetch/schemas';

export type { ContentTypes, DefaultContentType } from './http/content-type';
export {
  ContentType,
  DEFAULT_CONSUMES,
  DEFAULT_CONTENT_TYPE,
  DEFAULT_PRODUCES,
} from './http/content-type';
export type {
  GuardedHeaderFields,
  HeaderGuards,
  HttpHeaders,
} from './http/headers';
export { dropHeaders, HttpHeader, mergeHeaders } from './http/headers';
export type { HttpMethods } from './http/method';
export {
  BODYLESS_METHOD,
  HttpMethod,
  isBodylessMethod,
} from './http/method';
export type { FailureStatuses, HttpStatuses } from './http/status';
export {
  BODYLESS_STATUS,
  HttpStatus,
  isBodylessStatus,
  isErrorStatus,
  STATUS_TEXT,
} from './http/status';
export type {
  ErrorContext,
  RequestContext,
  ResponseContext,
  SuccessContext,
} from './plugins/context';
export type { DefinePluginOptions } from './plugins/define';
export { definePlugin } from './plugins/define';
export { createRequestId, generateRequestId } from './plugins/requestId';
export type {
  FetchHooks,
  FetchPlugin,
  InferPluginOptions,
} from './plugins/types';
export type {
  CallOptions,
  Client,
  ClientConfig,
  ClientOptions,
  ClientResult,
  RouteErrorDetails,
  RouteMethod,
} from './routes/client';
export { createClient } from './routes/client';
export type {
  AnyRoute,
  PassthroughRoute,
  RouteBodySchema,
  RouteConsumes,
  RouteErrorSchema,
  RouteMimesRefusal,
  RouteProduces,
  RouteQuerySchema,
  RouteResponseSchema,
  SchemaRoute,
} from './routes/define';
export {
  definePath,
  defineRoute,
} from './routes/define';

export {
  defineParamsSerializer,
  defineQuerySerializer,
} from './serializers/define';
export type { DefaultParamsSerializer } from './serializers/params';
export { defaultParamsSerializer } from './serializers/params';
export type {
  DefaultQuerySerializer,
  QueryPrimitive,
  QueryRecord,
} from './serializers/query';
export { defaultQuerySerializer } from './serializers/query';
export type {
  AnyParamsSerializer,
  AnyQuery,
  AnyQuerySerializer,
  InferPathParamRecord,
  ParamsSerializer,
  QuerySerializer,
  Serializers,
} from './serializers/types';
export type { InferSchema, StandardSchemaV1 } from './standard-schema';
export { shape, voidSchema } from './standard-schema';
export type { BRAND_SYMBOL, Brand } from './utils/brand';
export type { CompileError, ShownError } from './utils/compile-error';
