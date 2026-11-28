import type { InferBodyFromSchema, InferRequestBody } from '@/codecs/resolve';
import type { AnyCodec } from '@/codecs/types';
import type { DefaultContentType } from '@/constants';
import type { AducePlugin } from '@/plugins/types';
import type { DefaultParamsSerializer } from '@/serializers/params';
import type { DefaultQuerySerializer } from '@/serializers/query';
import type { AnyParamsSerializer, AnyQuerySerializer, InferQueryType } from '@/serializers/types';
import type { StandardSchemaV1 } from '@/standard-schema';

import type { CompileError } from './errors';
import type { HttpMethods } from './method';

export type UseContentTypeConfigOption =
  CompileError<'Providing the `Content-Type` header is forbidden. Use the `consumes` config option instead, as this will provide stricter type checking.'>;
export type UseProducesConfigOption =
  CompileError<'Providing the `Accept` header is forbidden. Use the `produces` config option instead, as this will provide stricter type checking.'>;

export type CommonHeaders = {
  readonly authorization?: string;
  // Forbidden as the `consumes` option takes precedence.
  // Yes, someone could write `cOntent-type` or `CONTENT-TyPE`, or any other case variation, but
  // that's dumb anyway and it would just ovewritten by `consumes`.
  readonly 'content-type'?: UseContentTypeConfigOption;
  readonly 'Content-Type'?: UseContentTypeConfigOption;
  readonly 'CONTENT-TYPE'?: UseContentTypeConfigOption;
  // Forbidden as the `produces` option takes precedence, for the same reasons as above.
  readonly accept?: UseProducesConfigOption;
  readonly Accept?: UseProducesConfigOption;
  readonly ACCEPT?: UseProducesConfigOption;
};

export type CustomHeaders<THeaders extends Record<string, string> = Record<string, never>> =
  CommonHeaders & Readonly<THeaders> & Readonly<Record<string, string | undefined>>;

export type FetchEsque = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export type AduceSchemas<
  TBodySchema extends StandardSchemaV1 | undefined = undefined,
  TResponseSchema extends StandardSchemaV1 = StandardSchemaV1,
  TQuerySchema extends StandardSchemaV1 | undefined = StandardSchemaV1 | undefined,
  TErrorSchema extends StandardSchemaV1 | undefined = undefined,
> = {
  readonly body?: TBodySchema;
  readonly query?: TQuerySchema;
  readonly response: TResponseSchema;
  readonly error?: TErrorSchema;
};

export type InferErrorDetails<TErrorSchema extends StandardSchemaV1 | undefined> =
  TErrorSchema extends StandardSchemaV1 ? StandardSchemaV1.InferOutput<TErrorSchema> : unknown;

export type InferBody<
  TBodySchema extends StandardSchemaV1 | undefined,
  TCodecs extends readonly AnyCodec[],
  TConsumes extends string,
> = TBodySchema extends StandardSchemaV1
  ? InferBodyFromSchema<StandardSchemaV1.InferInput<TBodySchema>, TCodecs, TConsumes>
  : InferRequestBody<TCodecs, TConsumes>;

/**
 * Options that are exposed when `passthrough` is not enabled.
 */
export type AduceNonPassthroughOptions<
  TConsumes extends string = DefaultContentType,
  TCodecs extends readonly AnyCodec[] = readonly [],
  TResponseSchema extends StandardSchemaV1 = StandardSchemaV1,
  TBodySchema extends StandardSchemaV1 | undefined = undefined,
  TErrorSchema extends StandardSchemaV1 | undefined = undefined,
  TQuerySchema extends StandardSchemaV1 | undefined = undefined,
> = {
  /**
   * The body of the request.
   *
   * The type of this is initially inferred from the codec that matches the mime type of `consumes`.
   * If `schemas.body` is supplied, the chosen codec's body type will be further validated and
   * narrowed against the schema.
   */
  readonly body?: InferBody<TBodySchema, TCodecs, TConsumes>;
  /**
   * The mime type of the data that this endpoint accepts. It gives a type to `body` of the fetch
   * parameters, sets the `Content-Type` header, and controls how the body is serialized.
   *
   * If `passthrough` is enabled, this is forbidden. The body is relayed as the bytes it already is,
   * so no codec is chosen and no `Content-Type` is set on its behalf.
   *
   * This is a single mime type, not an array, as `Content-Type` only takes a single value.
   */
  readonly consumes?: TConsumes;
  /**
   * A list of mime types that the endpoint may produce, most preferred first. It sets the `Accept`
   * header on the request.
   * A response with a `Content-Type` that does not match one of the mime types in this array will
   * cause an error.
   *
   * This sets the `Accept` header, which is why providing that header directly is forbidden, and
   * why this can take an array, as the `Accept` header permits multiple entries.
   *
   * If `passthrough` is enabled this is forbidden, as nothing is decoded, so there is no
   * representation to choose. Any `Accept` header given is forwarded as-is.
   *
   * Defaults to JSON only.
   */
  readonly produces?: readonly string[];

  /**
   * Schemas for the data crossing the wire, validated in whichever direction they are given.
   *
   * If `passthrough` is enabled this is forbidden. Neither body is read, so there is nothing to
   * validate in either direction.
   */
  readonly schemas?: AduceSchemas<TBodySchema, TResponseSchema, TQuerySchema, TErrorSchema>;
  /**
   * Defaults to true (throw an AduceError on failure). `.raw()` ignores this and always throws.
   *
   * Setting `passthrough` invalidates this option, as a passthrough route will never throw.
   */
  readonly throw?: boolean;
};

export type AduceOptions<
  TConsumes extends string = DefaultContentType,
  TCodecs extends readonly AnyCodec[] = readonly [],
  TResponseSchema extends StandardSchemaV1 = StandardSchemaV1,
  TBodySchema extends StandardSchemaV1 | undefined = undefined,
  TErrorSchema extends StandardSchemaV1 | undefined = undefined,
  TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
  TQuerySchema extends StandardSchemaV1 | undefined = undefined,
  TParamSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
  THeaders extends Record<string, string> = Record<string, never>,
  TPassthrough extends boolean = boolean,
> = Readonly<Omit<RequestInit, 'body' | 'headers' | 'method'>> & {
  readonly customFetchImpl?: FetchEsque;
  readonly serializers?: {
    readonly query?: TQuerySerializer;
    readonly params?: TParamSerializer;
  };
  readonly plugins?: readonly AducePlugin[];
  readonly baseUrl?: string;
  readonly headers?: CustomHeaders<THeaders> | Headers;
  readonly query?: InferQueryType<TQuerySerializer, TQuerySchema>;
  readonly params?: Record<string, string>;
  readonly duplex?: 'full' | 'half';
  readonly method?: HttpMethods;
  /**
   * The codecs available to the fetch that it may use to serialize the body. The codec choses
   * depends on the mime type of `consumes`.
   *
   * The default codecs installed are:
   * - JSON
   * - Text
   * - Multipart form data
   * - Urlencoded form data
   * - Blob
   *
   * Supplying custom codecs will merge them with the default and give higher precedence
   * to custom ones.
   */
  readonly codecs?: TCodecs;
} & (TPassthrough extends true
    ? {
        /**
         * Passes through both bodies without reading them, for a request that simply sits in the
         * middle but doesn't need to read the body. A streamable Response is returned and no schema
         * is needed.
         *
         * The status is relayed too, so an error status resolves rather than throwing. Only a
         * network failure throws, as then there is no response to pass on.
         */
        readonly passthrough: true;
        // readonly consumes?: never;
        // readonly produces?: never;
        // readonly schemas?: never;
        // readonly throw?: never;
        /**
         * If `passthrough` is true, this is `BodyInit` as the request is sent as-is.
         */
        body?: BodyInit;
      }
    : {
        readonly passthrough?: false;
      } & AduceNonPassthroughOptions<
        TConsumes,
        TCodecs,
        TResponseSchema,
        TBodySchema,
        TErrorSchema,
        TQuerySchema
      >);

export const unvalidated = <T = unknown>(): StandardSchemaV1<T, T> => ({
  '~standard': { version: 1, vendor: 'aduce', validate: (value) => ({ value: value as T }) },
});

export const voidSchema = (): StandardSchemaV1<undefined, undefined> => ({
  '~standard': {
    version: 1,
    vendor: 'aduce',
    validate: (value) =>
      value === undefined || value === null
        ? { value: undefined }
        : { issues: [{ message: 'Expected an empty response body.' }] },
  },
});
