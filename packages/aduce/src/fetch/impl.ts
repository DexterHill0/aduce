import type { AnyCodec } from '../codecs/types';
import type { DefaultContentType } from '../constants';
import type { DefaultParamsSerializer } from '../serializers/params';
import type { DefaultQuerySerializer } from '../serializers/query';
import type { AnyParamsSerializer, AnyQuerySerializer } from '../serializers/types';
import type { StandardSchemaV1 } from '../standard-schema';
import type { AduceOptions, CallResult, InferErrorDetails } from './options';
import {
  executeRequest,
  type RequestEnvelope,
  resolveCall,
  type ThrowFalseResult,
} from './request';

// Normal fetch function overload types.
export type AduceFetchFunction = {
  // `passthrough: true` overload.
  <
    TUrl extends string = string,
    const TCodecs extends readonly AnyCodec[] = readonly [],
    TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
    TQuerySchema extends StandardSchemaV1 | undefined = undefined,
    TParamsSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
  >(
    path: TUrl,
    options: AduceOptions<
      DefaultContentType,
      readonly [DefaultContentType],
      TCodecs,
      undefined,
      undefined,
      undefined,
      TQuerySerializer,
      TQuerySchema,
      TParamsSerializer,
      true,
      TUrl
    >,
  ): Promise<Response>;
  // `passthrough: false` & `throw: false` overload.
  <
    TUrl extends string = string,
    const TConsumes extends string = DefaultContentType,
    const TProduces extends readonly [string, ...string[]] = readonly [DefaultContentType],
    const TCodecs extends readonly AnyCodec[] = readonly [],
    TResponseSchema extends StandardSchemaV1 | undefined = undefined,
    TBodySchema extends StandardSchemaV1 | undefined = undefined,
    TErrorSchema extends StandardSchemaV1 | undefined = undefined,
    TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
    TQuerySchema extends StandardSchemaV1 | undefined = undefined,
    TParamsSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
  >(
    path: TUrl,
    options: AduceOptions<
      TConsumes,
      TProduces,
      TCodecs,
      TResponseSchema,
      TBodySchema,
      TErrorSchema,
      TQuerySerializer,
      TQuerySchema,
      TParamsSerializer,
      false,
      TUrl
    > & { throw: false },
  ): Promise<
    ThrowFalseResult<
      CallResult<false, TResponseSchema, TCodecs, TProduces[number]>,
      InferErrorDetails<TErrorSchema>
    >
  >;
  // `passthrough: false` & `throw: true` overload.
  <
    TUrl extends string = string,
    const TConsumes extends string = DefaultContentType,
    const TProduces extends readonly [string, ...string[]] = readonly [DefaultContentType],
    const TCodecs extends readonly AnyCodec[] = readonly [],
    TResponseSchema extends StandardSchemaV1 | undefined = undefined,
    TBodySchema extends StandardSchemaV1 | undefined = undefined,
    TErrorSchema extends StandardSchemaV1 | undefined = undefined,
    TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
    TQuerySchema extends StandardSchemaV1 | undefined = undefined,
    TParamsSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
  >(
    path: TUrl,
    options: AduceOptions<
      TConsumes,
      TProduces,
      TCodecs,
      TResponseSchema,
      TBodySchema,
      TErrorSchema,
      TQuerySerializer,
      TQuerySchema,
      TParamsSerializer,
      false,
      TUrl
    > & { throw?: true },
  ): Promise<CallResult<false, TResponseSchema, TCodecs, TProduces[number]>>;
};

// Raw fetch function type.
export type AduceFetchRawFunction = <
  TUrl extends string = string,
  const TConsumes extends string = DefaultContentType,
  const TProduces extends readonly [string, ...string[]] = readonly [DefaultContentType],
  const TCodecs extends readonly AnyCodec[] = readonly [],
  TResponseSchema extends StandardSchemaV1 | undefined = undefined,
  TBodySchema extends StandardSchemaV1 | undefined = undefined,
  TErrorSchema extends StandardSchemaV1 | undefined = undefined,
  TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
  TQuerySchema extends StandardSchemaV1 | undefined = undefined,
  TParamsSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
>(
  path: TUrl,
  options: AduceOptions<
    TConsumes,
    TProduces,
    TCodecs,
    TResponseSchema,
    TBodySchema,
    TErrorSchema,
    TQuerySerializer,
    TQuerySchema,
    TParamsSerializer,
    false,
    TUrl
  >,
) => Promise<RequestEnvelope<CallResult<false, TResponseSchema, TCodecs, TProduces[number]>>>;

const fetchRaw = async (path: string, options: AduceOptions): Promise<RequestEnvelope> =>
  executeRequest(path, options);

export const fetch = resolveCall as unknown as AduceFetchFunction & {
  raw: AduceFetchRawFunction;
};

Object.assign(fetch, { raw: fetchRaw });
