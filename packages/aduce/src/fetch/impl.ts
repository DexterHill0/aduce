import type { AnyCodec } from '../codecs/types';
import type { DefaultContentType } from '../constants';
import type { AduceOptions, InferErrorDetails, InferResponse } from './options';
import type { DefaultParamsSerializer } from '../serializers/params';
import type { DefaultQuerySerializer } from '../serializers/query';
import type { AnyParamsSerializer, AnyQuerySerializer } from '../serializers/types';
import type { StandardSchemaV1 } from '../standard-schema';
import type { NoProperties } from '../utils/types';

import { AduceError } from './errors';
import { executeRequest, type RequestEnvelope, type ThrowFalseResult } from './request';

/**
 * What a one-off fetch resolves to. The same inference a route call uses, so the two cannot
 * disagree on what a given schema and `produces` pair means.
 */
type FetchResult<
  TResponseSchema extends StandardSchemaV1,
  TCodecs extends readonly AnyCodec[],
  TProduces extends readonly [string, ...string[]],
> = InferResponse<TResponseSchema, 'deserialize', TCodecs, TProduces[number]>;

export type AduceFetchOptions<
  TUrl extends string = string,
  TConsumes extends string = DefaultContentType,
  TProduces extends readonly [string, ...string[]] = readonly [string, ...string[]],
  TCodecs extends readonly AnyCodec[] = readonly [],
  TResponseSchema extends StandardSchemaV1 = StandardSchemaV1,
  TBodySchema extends StandardSchemaV1 | undefined = undefined,
  TErrorSchema extends StandardSchemaV1 | undefined = undefined,
  TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
  TQuerySchema extends StandardSchemaV1 | undefined = undefined,
  TParamsSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
  TPassthrough extends boolean = false,
  // Not an `Omit` of `AduceOptions` with `params` replaced: `AduceOptions` is a conditional on
  // `TPassthrough`, so `keyof` it cannot be computed until that resolves, and an `Omit` over it
  // defeats inference for every type parameter inside the conditional.
> = AduceOptions<
  TConsumes,
  TProduces,
  TCodecs,
  TResponseSchema,
  TBodySchema,
  TErrorSchema,
  TQuerySerializer,
  TQuerySchema,
  TParamsSerializer,
  TPassthrough,
  TUrl
>;

export type AduceFetchFunction = {
  <
    TUrl extends string = string,
    const TConsumes extends string = DefaultContentType,
    const TProduces extends readonly [string, ...string[]] = readonly [string, ...string[]],
    const TCodecs extends readonly AnyCodec[] = readonly [],
    TResponseSchema extends StandardSchemaV1 = StandardSchemaV1,
    TBodySchema extends StandardSchemaV1 | undefined = undefined,
    TErrorSchema extends StandardSchemaV1 | undefined = undefined,
    TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
    TQuerySchema extends StandardSchemaV1 | undefined = undefined,
    TParamsSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
    const TPassthrough extends boolean = false,
  >(
    path: TUrl,
    options: AduceFetchOptions<
      TUrl,
      TConsumes,
      TProduces,
      TCodecs,
      TResponseSchema,
      TBodySchema,
      TErrorSchema,
      TQuerySerializer,
      TQuerySchema,
      TParamsSerializer,
      TPassthrough
    > &
      (TPassthrough extends true ? NoProperties : { throw: false }),
  ): Promise<
    ThrowFalseResult<
      FetchResult<TResponseSchema, TCodecs, TProduces>,
      InferErrorDetails<TErrorSchema>
    >
  >;
  <
    TUrl extends string = string,
    const TConsumes extends string = DefaultContentType,
    const TProduces extends readonly [string, ...string[]] = readonly [string, ...string[]],
    const TCodecs extends readonly AnyCodec[] = readonly [],
    TResponseSchema extends StandardSchemaV1 = StandardSchemaV1,
    TBodySchema extends StandardSchemaV1 | undefined = undefined,
    TErrorSchema extends StandardSchemaV1 | undefined = undefined,
    TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
    TQuerySchema extends StandardSchemaV1 | undefined = undefined,
    TParamsSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
    const TPassthrough extends boolean = false,
  >(
    path: TUrl,
    options: AduceFetchOptions<
      TUrl,
      TConsumes,
      TProduces,
      TCodecs,
      TResponseSchema,
      TBodySchema,
      TErrorSchema,
      TQuerySerializer,
      TQuerySchema,
      TParamsSerializer,
      TPassthrough
    > &
      (TPassthrough extends true ? NoProperties : { throw?: true }),
  ): Promise<FetchResult<TResponseSchema, TCodecs, TProduces>>;
};

export type AduceFetchRawFunction = <
  TUrl extends string = string,
  const TConsumes extends string = DefaultContentType,
  const TProduces extends readonly [string, ...string[]] = readonly [string, ...string[]],
  const TCodecs extends readonly AnyCodec[] = readonly [],
  TResponseSchema extends StandardSchemaV1 = StandardSchemaV1,
  TBodySchema extends StandardSchemaV1 | undefined = undefined,
  TErrorSchema extends StandardSchemaV1 | undefined = undefined,
  TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
  TQuerySchema extends StandardSchemaV1 | undefined = undefined,
  TParamsSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
  const TPassthrough extends boolean = false,
>(
  path: TUrl,
  options: AduceFetchOptions<
    TUrl,
    TConsumes,
    TProduces,
    TCodecs,
    TResponseSchema,
    TBodySchema,
    TErrorSchema,
    TQuerySerializer,
    TQuerySchema,
    TParamsSerializer,
    TPassthrough
  >,
) => Promise<RequestEnvelope<FetchResult<TResponseSchema, TCodecs, TProduces>>>;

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
