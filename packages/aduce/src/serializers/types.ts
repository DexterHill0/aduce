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

/**
 * Extracts the name of the param from a string that may contain more than the param's name.
 *
 * Removes anything that has a file format in it. For example, `/:name.json` would wrongly
 * infer `name.json` as the param name instead of `name`.
 */
type CleanParamName<TCandidate extends string> = TCandidate extends `${infer Name}.${string}`
  ? Name
  : TCandidate;

/**
 * Extracts the `:param`'s from a path. This simply matches everything after the `:`,
 * including the `*` catch-all suffix. It is up to downstream types to handle this,
 * such as `{@link InferPathParamRecord}`.
 */
type PathParams<TPath extends string, TParams = never> =
  // If the URL is empty, return the params.
  TPath extends ''
    ? TParams
    : // If the URL matches `...:param(*?)/...`
      TPath extends `${string}:${infer Param}/${infer Rest}`
      ? // Recurse the rest of the URL, creating a union of param types.
        // `never` collapses out of the union, leaving only the types.
        PathParams<Rest, TParams | CleanParamName<Param>>
      : // If the last of the URL has a param with a trailing slash.
        TPath extends `${string}:${infer Param}/`
        ? TParams | CleanParamName<Param>
        : // If the last of the URL has a param with no trailing slash.
          TPath extends `${string}:${infer Param}`
          ? TParams | CleanParamName<Param>
          : // Whatever of the path is left no longer has any params in, so return the params
            // so far.
            TParams;

/**
 * Removes the `*` catch-all from the param (if there is one). Can't be part of
 * `{@link CleanParamName}` as that is called in `{@link PathParams}` and we need
 * the `*` to persist in that union.
 */
type RemoveCatchAllSuffix<TCandidate extends string> = TCandidate extends `${infer Name}*`
  ? Name
  : TCandidate;

/**
 * Returns the value type for a param. Catch-all params take arrays rather than a single value,
 * as they match the rest of the path in one go.
 */
type PathParamValue<TParam extends string, TValue, TScalar = Exclude<TValue, readonly unknown[]>> =
  // If the suffix-less name is the same as the original, there was no catch-all suffix.
  RemoveCatchAllSuffix<TParam> extends TParam ? TScalar : readonly TScalar[];

export type InferPathParamRecord<TParamValue, TPath extends string> = {
  // Map the union from `PathParams` into the correct key-value pair. A non-catch-all param
  // will be `TValue`, whereas a catch-all param will be `TValue[]`.
  // The `as` in the key doesn't change the value of `TParam`, it only replaces the _key_
  // itself, so `PathParamValue` still receives the param with the catch-all.
  readonly [TParam in PathParams<TPath> as RemoveCatchAllSuffix<
    CleanParamName<TParam>
  >]: PathParamValue<TParam, TParamValue>;
};

export type ParamsOption<TPath extends string, TParamsSerializer extends AnyParamsSerializer> = [
  string,
] extends [TPath]
  ? // An unresolved path has no inferrable params, so any record is allowed, as the path may have
    // params we don't know about.
    { readonly params?: Record<string, string> }
  : [
        // `InferPathParams` returns a union, so the array _prevents_ typescript
        // from distributing over each value in the union.
        PathParams<TPath>,
      ] extends [never]
    ? { readonly params?: never }
    : {
        readonly params: InferPathParamRecord<
          // If the param serializer is a record, infer the value type so it allows more
          // than just strings.
          InferParamsSerializerInput<TParamsSerializer> extends Record<string, infer TValue>
            ? TValue
            : string,
          PathParams<TPath>
        >;
      };
