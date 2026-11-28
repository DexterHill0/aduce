import type { StandardSchemaV1 } from '@/standard-schema';
import type { AnyObject } from '@/utils/types';

/**
 * Shared shape of a query serializer, so this doesn't enforce any rules such as symmetry.
 */
export type QuerySerializerShape<TEncode extends AnyObject = AnyObject, TDecode = TEncode> = {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly encode: (query: TEncode) => string;
  readonly decode: (searchParams: URLSearchParams) => TDecode;
};

/**
 * A query serializer. It must be symmetric, so query params encoded by this serializer can also
 * be decoded into the same object.
 */
export type QuerySerializer<
  TEncode extends AnyObject = AnyObject,
  TDecode extends TEncode = TEncode,
> = QuerySerializerShape<TEncode, TDecode>;

/**
 * The shape used wherever a query serializer is handled opaquely.
 */
export type AnyQuerySerializer = QuerySerializerShape<never, unknown>;

export type InferQuerySerializerInput<TQuerySerializer> = TQuerySerializer extends {
  encode: (query: infer TEncode) => string;
}
  ? TEncode
  : // `never` so query params can't be encoded if there isn't a serializer to encode them.
    never;

export type InferQuerySerializerOutput<TQuerySerializer> = TQuerySerializer extends {
  decode: (...args: never[]) => infer TDecode;
}
  ? TDecode
  : // Same as above.
    never;

export type InferQueryType<
  TQuerySerializer,
  TQuerySchema extends StandardSchemaV1 | undefined,
> = TQuerySchema extends StandardSchemaV1
  ? StandardSchemaV1.InferInput<TQuerySchema>
  : InferQuerySerializerInput<TQuerySerializer>;

/**
 * Has no `decode` so there is no need for a common `Shape`.
 */
export type ParamsSerializer<TParams extends Record<string, unknown> = Record<string, string>> = {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly encode: (path: string, params: TParams) => string;
};

export type AnyParamsSerializer = ParamsSerializer<never>;

export type InferParamsSerializerInput<TParamSerializer> = TParamSerializer extends {
  encode: (path: string, params: infer TParams) => string;
}
  ? TParams
  : never;

type PathParams<TUrl extends string, TParams = never> = TUrl extends ''
  ? TParams
  : TUrl extends `${string}:${infer Param}/${infer Rest}`
    ? PathParams<Rest, TParams | Param>
    : TUrl extends `${string}:${infer Param}/`
      ? TParams | Param
      : TUrl extends `${string}:${infer Param}`
        ? TParams | Param
        : never;

export type InferPathParams<TUrl extends string> = PathParams<TUrl>;

export type InferPathParamRecord<TParamSerializer, TParams extends string> =
  InferParamsSerializerInput<TParamSerializer> extends Record<string, infer TValue>
    ? Record<TParams, TValue>
    : Record<TParams, string>;
