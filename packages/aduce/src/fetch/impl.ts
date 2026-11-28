import type { AnyCodec } from '@/codecs/types';
import type { DefaultContentType } from '@/constants';
import type { AduceOptions, InferErrorDetails } from '@/fetch/options';
import type { DefaultParamsSerializer } from '@/serializers/params';
import type { DefaultQuerySerializer } from '@/serializers/query';
import type {
  AnyParamsSerializer,
  AnyQuerySerializer,
  InferPathParamRecord,
  InferPathParams,
} from '@/serializers/types';
import type { StandardSchemaV1 } from '@/standard-schema';

import { AduceError } from './errors';
import { executeRequest, type RequestEnvelope, type ThrowFalseResult } from './request';

type InferResponse<TResponseSchema extends StandardSchemaV1> =
  StandardSchemaV1.InferOutput<TResponseSchema>;

type ParamsRequirement<TUrl extends string, TParamSerializer> = [InferPathParams<TUrl>] extends [
  never,
]
  ? { readonly params?: undefined }
  : { readonly params: InferPathParamRecord<TParamSerializer, InferPathParams<TUrl>> };

export type AduceFetchOptions<
  TUrl extends string = string,
  TConsumes extends string = DefaultContentType,
  TCodecs extends readonly AnyCodec[] = readonly [],
  TResponseSchema extends StandardSchemaV1 = StandardSchemaV1,
  TBodySchema extends StandardSchemaV1 | undefined = undefined,
  TErrorSchema extends StandardSchemaV1 | undefined = undefined,
  TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
  TQuerySchema extends StandardSchemaV1 | undefined = undefined,
  TParamSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
  THeaders extends Record<string, string> = Record<string, never>,
  TPassthrough extends boolean = false,
> = Omit<
  AduceOptions<
    TConsumes,
    TCodecs,
    TResponseSchema,
    TBodySchema,
    TErrorSchema,
    TQuerySerializer,
    TQuerySchema,
    TParamSerializer,
    THeaders,
    TPassthrough
  >,
  'params'
> &
  ParamsRequirement<TUrl, TParamSerializer>;

export type AduceFetchFunction = {
  <
    TUrl extends string = string,
    const TConsumes extends string = DefaultContentType,
    const TCodecs extends readonly AnyCodec[] = readonly [],
    TResponseSchema extends StandardSchemaV1 = StandardSchemaV1,
    TBodySchema extends StandardSchemaV1 | undefined = undefined,
    TErrorSchema extends StandardSchemaV1 | undefined = undefined,
    TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
    TQuerySchema extends StandardSchemaV1 | undefined = undefined,
    TParamSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
    THeaders extends Record<string, string> = Record<string, never>,
    const TPassthrough extends boolean = false,
  >(
    path: TUrl,
    options: AduceFetchOptions<
      TUrl,
      TConsumes,
      TCodecs,
      TResponseSchema,
      TBodySchema,
      TErrorSchema,
      TQuerySerializer,
      TQuerySchema,
      TParamSerializer,
      THeaders,
      TPassthrough
    > &
      (TPassthrough extends true ? {} : { throw: false }),
  ): Promise<ThrowFalseResult<InferResponse<TResponseSchema>, InferErrorDetails<TErrorSchema>>>;
  <
    TUrl extends string = string,
    const TConsumes extends string = DefaultContentType,
    const TCodecs extends readonly AnyCodec[] = readonly [],
    TResponseSchema extends StandardSchemaV1 = StandardSchemaV1,
    TBodySchema extends StandardSchemaV1 | undefined = undefined,
    TErrorSchema extends StandardSchemaV1 | undefined = undefined,
    TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
    TQuerySchema extends StandardSchemaV1 | undefined = undefined,
    TParamSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
    THeaders extends Record<string, string> = Record<string, never>,
    const TPassthrough extends boolean = false,
  >(
    path: TUrl,
    options: AduceFetchOptions<
      TUrl,
      TConsumes,
      TCodecs,
      TResponseSchema,
      TBodySchema,
      TErrorSchema,
      TQuerySerializer,
      TQuerySchema,
      TParamSerializer,
      THeaders,
      TPassthrough
    > &
      (TPassthrough extends true ? {} : { throw?: true }),
  ): Promise<InferResponse<TResponseSchema>>;
};

export type AduceFetchRawFunction = <
  TUrl extends string = string,
  const TConsumes extends string = DefaultContentType,
  const TCodecs extends readonly AnyCodec[] = readonly [],
  TResponseSchema extends StandardSchemaV1 = StandardSchemaV1,
  TBodySchema extends StandardSchemaV1 | undefined = undefined,
  TErrorSchema extends StandardSchemaV1 | undefined = undefined,
  TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
  TQuerySchema extends StandardSchemaV1 | undefined = undefined,
  TParamSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
  THeaders extends Record<string, string> = Record<string, never>,
  const TPassthrough extends boolean = false,
>(
  path: TUrl,
  options: AduceFetchOptions<
    TUrl,
    TConsumes,
    TCodecs,
    TResponseSchema,
    TBodySchema,
    TErrorSchema,
    TQuerySerializer,
    TQuerySchema,
    TParamSerializer,
    THeaders,
    TPassthrough
  >,
) => Promise<RequestEnvelope<InferResponse<TResponseSchema>>>;

const aduceFetchImpl = async (path: string, options: AduceOptions): Promise<unknown> => {
  if (options.passthrough !== true && options.throw === false) {
    try {
      const envelope = await executeRequest(path, options);

      return { data: envelope.data, error: null };
    } catch (error) {
      if (error instanceof AduceError) {
        return { data: null, error };
      }

      throw error;
    }
  }

  const envelope = await executeRequest(path, options);

  return envelope.data;
};

const fetchRaw = async (path: string, options: AduceOptions): Promise<RequestEnvelope> =>
  executeRequest(path, options);

export const fetch = aduceFetchImpl as unknown as AduceFetchFunction & {
  raw: AduceFetchRawFunction;
};

Object.assign(fetch, { raw: fetchRaw });
