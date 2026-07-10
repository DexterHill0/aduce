import type { StandardSchemaV1 } from '@/standard-schema';
import type { AnyObject } from '@/utils/types';

export type QueryPrimitive = string | number | boolean;

export type QuerySerializer<TQuery extends AnyObject = AnyObject> = {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly encode: (query: TQuery) => string;
};

export type AnyQuerySerializer = {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly encode: (query: never) => string;
};

export type InferQuerySerializerInput<TQuerySerializer> = TQuerySerializer extends {
  encode: (query: infer TQuery, ...rest: never[]) => string;
}
  ? TQuery
  : AnyObject;

export type InferQueryType<
  TQuerySerializer,
  TQuerySchema extends StandardSchemaV1 | undefined,
> = TQuerySchema extends StandardSchemaV1
  ? StandardSchemaV1.InferInput<TQuerySchema>
  : InferQuerySerializerInput<TQuerySerializer>;

export type ParamsSerializer<TParams extends Record<string, unknown> = Record<string, string>> = {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly encode: (path: string, params: TParams) => string;
};

export type AnyParamsSerializer = {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly encode: (path: string, params: never) => string;
};

export type InferParamsSerializerInput<TParamSerializer> = TParamSerializer extends {
  encode: (path: string, params: infer TParams, ...rest: never[]) => string;
}
  ? TParams
  : Record<string, string>;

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
