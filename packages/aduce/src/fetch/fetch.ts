import type { AnyCodec } from '../codecs/types';
import type { DefaultContentType } from '../http/content-type';
import type { DefaultParamsSerializer } from '../serializers/params';
import type { DefaultQuerySerializer } from '../serializers/query';
import type { AnyParamsSerializer, AnyQuerySerializer } from '../serializers/types';
import type { StandardSchemaV1 } from '../standard-schema';
import {
  type CapturedStatus,
  type CaptureEnvelope,
  type RequestEnvelope,
  resolveCall,
} from './execute';
import type { Produces } from './negotiation';
import type { CaptureOption, RequestOptions } from './options';
import type { CallResult, InferErrorDetails } from './schemas';

// Normal fetch function overload types.
export type FetchFunction = {
  // `passthrough: true` overload.
  <
    TUrl extends string = string,
    const TCodecs extends readonly AnyCodec[] = readonly [],
    TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
    TQuerySchema extends StandardSchemaV1 | undefined = undefined,
    TParamsSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
  >(
    path: TUrl,
    options: RequestOptions<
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
  ): Promise<RequestEnvelope<CallResult<true, undefined, TCodecs, DefaultContentType>>>;
  // `passthrough: false` & `capture` overload.
  <
    TUrl extends string = string,
    const TConsumes extends string = DefaultContentType,
    const TProduces extends Produces = readonly [DefaultContentType],
    const TCodecs extends readonly AnyCodec[] = readonly [],
    TResponseSchema extends StandardSchemaV1 | undefined = undefined,
    TBodySchema extends StandardSchemaV1 | undefined = undefined,
    TErrorSchema extends StandardSchemaV1 | undefined = undefined,
    TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
    TQuerySchema extends StandardSchemaV1 | undefined = undefined,
    TParamsSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
    const TCapture extends CaptureOption = true,
  >(
    path: TUrl,
    options: RequestOptions<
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
    > & { capture: TCapture },
  ): Promise<
    CaptureEnvelope<
      CallResult<false, TResponseSchema, TCodecs, TProduces[number]>,
      InferErrorDetails<TErrorSchema>,
      CapturedStatus<TCapture>
    >
  >;
  // `passthrough: false` & no `capture` overload.
  <
    TUrl extends string = string,
    const TConsumes extends string = DefaultContentType,
    const TProduces extends Produces = readonly [DefaultContentType],
    const TCodecs extends readonly AnyCodec[] = readonly [],
    TResponseSchema extends StandardSchemaV1 | undefined = undefined,
    TBodySchema extends StandardSchemaV1 | undefined = undefined,
    TErrorSchema extends StandardSchemaV1 | undefined = undefined,
    TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
    TQuerySchema extends StandardSchemaV1 | undefined = undefined,
    TParamsSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
  >(
    path: TUrl,
    options: RequestOptions<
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
    > & { capture?: undefined },
  ): Promise<RequestEnvelope<CallResult<false, TResponseSchema, TCodecs, TProduces[number]>>>;
};

export const fetch = resolveCall as unknown as FetchFunction;
