import type { InferSchema, StandardSchemaV1 } from '../standard-schema';
import type { CompileError } from '../utils/compile-error';
import type { WidenInterfaces } from '../utils/types';

/**
 * What a query serializer can encode. Wider than a `Record` so a serializer can take
 * `URLSearchParams`.
 */
export type AnyQuery = object;

/**
 * Shared shape of a query serializer, so this doesn't enforce any rules such as symmetry.
 */
export type QuerySerializerShape<TEncode extends AnyQuery = AnyQuery, TDecode = TEncode> = {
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
  TEncode extends AnyQuery = AnyQuery,
  TDecode extends TEncode = TEncode,
> = QuerySerializerShape<TEncode, TDecode>;

/**
 * The shape used for an opaque query serializer.
 *
 * This is only used as a constraint on a generic, never an argument or default. The `encode`
 * function takes `never` (which allows all query serializers to narrow the type), but it means
 * nothing useful can be inferred from it as it would only infer `never`.
 *
 * Any serializer taken as an argument should be a generic with this as the constraint.
 */
export type AnyQuerySerializer = QuerySerializerShape<never, unknown>;

type InferQuerySerializerInput<TQuerySerializer extends AnyQuerySerializer> = Parameters<
  TQuerySerializer['encode']
>[0];

export type InferQuerySerializerOutput<TQuerySerializer extends AnyQuerySerializer> = ReturnType<
  TQuerySerializer['decode']
>;

type QuerySchemaIsIncompatibleWithSerializer =
  CompileError<'The query schema describes a shape the query serializer cannot encode. Either change the schema, or supply a serializer whose `encode` accepts it. A serializer passed as `AnyQuerySerializer` encodes nothing, so take a type parameter constrained to it instead.'>;

/**
 * The query a caller may pass.
 */
export type InferQueryType<
  TQuerySerializer extends AnyQuerySerializer,
  TQuerySchema extends StandardSchemaV1 | undefined,
  // The type the query encoder `encode` takes.
  TEncode = InferQuerySerializerInput<TQuerySerializer>,
> =
  // If a schema was provided.
  TQuerySchema extends StandardSchemaV1
    ? // The schema input must extends the encoders input, so the encoder
      // is able to encode the value.
      [WidenInterfaces<InferSchema<TQuerySchema, 'input'>>] extends [TEncode]
      ? InferSchema<TQuerySchema, 'input'>
      : QuerySchemaIsIncompatibleWithSerializer
    : // Otherwise just use the encoder input
      TEncode;

/**
 * Has no `decode` so there is no need for a common `Shape`.
 */
export type ParamsSerializer<TParams extends Record<string, unknown> = Record<string, string>> = {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly encode: (path: string, params: TParams) => string;
};

/**
 * A constraint rather than an argument or default. See `AnyQuerySerializer` for the reason.
 */
export type AnyParamsSerializer = ParamsSerializer<never>;

export type Serializers<
  TQuerySerializer extends AnyQuerySerializer = AnyQuerySerializer,
  TParamsSerializer extends AnyParamsSerializer = AnyParamsSerializer,
> = {
  readonly query?: TQuerySerializer;
  readonly params?: TParamsSerializer;
};

/** Read off `encode` for the same reason as the query serializer's input. */
type InferParamsSerializerInput<TParamsSerializer extends AnyParamsSerializer> = Parameters<
  TParamsSerializer['encode']
>[1];

type PathParams<TUrl extends string, TParams = never> =
  // If the URL is empty, return the params.
  TUrl extends ''
    ? TParams
    : // If the URL matches `...:param/...`
      TUrl extends `${string}:${infer Param}/${infer Rest}`
      ? // Recurse the rest of the URL, creating a union of param types.
        // `never` collapses out of the union, leaving only the types.
        PathParams<Rest, TParams | Param>
      : // If the last of the URL has a param with a trailing slash.
        TUrl extends `${string}:${infer Param}/`
        ? TParams | Param
        : // If the last of the URL has a param with no trailing slash.
          TUrl extends `${string}:${infer Param}`
          ? TParams | Param
          : never;

export type InferPathParams<TUrl extends string> = PathParams<TUrl>;

type InferPathParamRecord<TParamsSerializer extends AnyParamsSerializer, TParams extends string> =
  // If the param serializer is a record, infer the value type so it allows more
  // than just strings.
  InferParamsSerializerInput<TParamsSerializer> extends Record<string, infer TValue>
    ? Record<TParams, TValue>
    : // Otherwise default to strings-only.
      Record<TParams, string>;

export type ParamsOption<TPath extends string, TParamsSerializer extends AnyParamsSerializer> = [
  string,
] extends [TPath]
  ? // An unresolved path names no params, so any record is allowed. Without this the next branch
    // would read an unknown path as having no params and forbid them outright.
    { readonly params?: Record<string, string> }
  : [
        // `InferPathParams` returns a union, so the array _prevents_ typescript
        // from distributing over each value in the union.
        InferPathParams<TPath>,
      ] extends [never]
    ? { readonly params?: never }
    : { readonly params: InferPathParamRecord<TParamsSerializer, InferPathParams<TPath>> };
