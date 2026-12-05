import type { MimeTypesMustBeLiteral } from '../codecs/mime';
import type {
  CodecRoles,
  InferBodyFromSchema,
  InferRequestBody,
  InferResponseBody,
  MimesIncompatibleWithSchema,
  ResponseSchemaIsIncompatibleWithCodec,
} from '../codecs/resolve';
import type { AnyCodec } from '../codecs/types';
import type { DefaultContentType } from '../constants';
import type { AducePlugin } from '../plugins/types';
import type { DefaultParamsSerializer } from '../serializers/params';
import type { DefaultQuerySerializer } from '../serializers/query';
import type {
  AnyParamsSerializer,
  AnyQuerySerializer,
  InferQueryType,
  ParamsOption,
  Serializers,
} from '../serializers/types';
import type { InferSchema, StandardSchemaV1 } from '../standard-schema';
import type { NoProperties } from '../utils/types';

import type { CompileError } from './errors';
import type { HttpMethods, IsBodylessMethod } from './method';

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

/**
 * Headers for a passthrough request. No headers are forbidden here, as a passthrough does
 * not deal with codecs.
 */
type PassthroughHeaders = Readonly<Record<string, string | undefined>>;

export type HeadersFor<TPassthrough extends boolean> = TPassthrough extends true
  ? // Passthrough uses plain headers.
    PassthroughHeaders | Headers
  : // Otherwise use the custom headers with forbidden options to prevent collisions with codecs.
    CustomHeaders<Record<string, string>> | Headers;

export type FetchEsque = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/**
 * The fetch config. Contains everything in `RequestInit`, except the fields Aduce controls.
 */
export type AduceRequestInit = Readonly<Omit<RequestInit, 'body' | 'headers' | 'method'>> & {
  readonly duplex?: 'full' | 'half';
};

/**
 * What content a route or a fetch will accept and respond with.
 */
export type ContentNegotiation<
  TConsumes extends string = string,
  TProduces extends readonly [string, ...string[]] = readonly [string, ...string[]],
> = {
  /**
   * The mime type of the data this endpoint accepts. It gives a type to `body`, sets the
   * `Content-Type` header, and chooses the codec that serializes the body.
   *
   * A single mime type rather than a list, as `Content-Type` carries one value and the caller
   * chooses it.
   *
   * Forbidden under `passthrough` as the body is relayed whole, so no codec is chosen and
   * no `Content-Type` is set automatically.
   */
  readonly consumes?: TConsumes;
  /**
   * The mime types this endpoint may produce, most preferred first. It sets the `Accept` header,
   * which is why supplying that header directly is forbidden, and why this takes a list.
   *
   * A response whose `Content-Type` matches none of them is an error.
   *
   * Forbidden under `passthrough`, as nothing is decoded and so there is no representation to
   * choose. Any `Accept` header given is forwarded as-is. Defaults to JSON alone.
   */
  readonly produces?: TProduces;
};

/**
 * `consumes` is dropped for a method that sends no body, as there is then nothing to serialize.
 */
export type NegotiationFor<
  TMethod extends HttpMethods,
  TConsumes extends string,
  TProduces extends readonly [string, ...string[]],
> = Pick<ContentNegotiation<string, TProduces>, 'produces'> &
  (IsBodylessMethod<TMethod> extends true
    ? NoProperties
    : Pick<ContentNegotiation<TConsumes>, 'consumes'>);

/**
 * The schemas for all the data in a network request.
 *
 * A schema is validated by whichever side receives what it describes, so each one runs once per
 * request rather than twice on the request and the response.
 */
export type SchemaFields<
  TBodySchema extends StandardSchemaV1 | undefined = StandardSchemaV1 | undefined,
  TResponseSchema extends StandardSchemaV1 | undefined = StandardSchemaV1 | undefined,
  TQuerySchema extends StandardSchemaV1 | undefined = StandardSchemaV1 | undefined,
  TErrorSchema extends StandardSchemaV1 | undefined = StandardSchemaV1 | undefined,
> = {
  /**
   * Used on the client to type `body`. Used on the handler (if there is one) as validation.
   */
  readonly body?: TBodySchema;
  /**
   * Used on the client to type `query`. Used on the handler (if there is one) as validation.
   */
  readonly query?: TQuerySchema;
  /**
   * Validated on the client. Used on the handler (if there is one) as the return type.
   */
  readonly response?: TResponseSchema;
  /**
   * Parsed into `AduceError.details` when a request fails. Only observable in the types on a
   * call made with `throw: false`, since a thrown error is not part of a return type.
   */
  readonly error?: TErrorSchema;
};

/**
 * `body` is dropped for a method that sends none, so declaring one is not merely unused but
 * unassignable.
 */
export type AduceSchemas<
  TMethod extends HttpMethods = HttpMethods,
  TBodySchema extends StandardSchemaV1 | undefined = undefined,
  TResponseSchema extends StandardSchemaV1 | undefined = undefined,
  TQuerySchema extends StandardSchemaV1 | undefined = StandardSchemaV1 | undefined,
  TErrorSchema extends StandardSchemaV1 | undefined = undefined,
  TFields = SchemaFields<TBodySchema, TResponseSchema, TQuerySchema, TErrorSchema>,
> = Pick<TFields, Extract<'query' | 'response' | 'error', keyof TFields>> &
  (IsBodylessMethod<TMethod> extends true
    ? NoProperties
    : Pick<TFields, Extract<'body', keyof TFields>>);

export type InferErrorDetails<TErrorSchema extends StandardSchemaV1 | undefined> =
  TErrorSchema extends StandardSchemaV1 ? InferSchema<TErrorSchema, 'output'> : unknown;

export type InferBody<
  TBodySchema extends StandardSchemaV1 | undefined,
  TCodecs extends readonly AnyCodec[],
  TConsumes extends string,
> = TBodySchema extends StandardSchemaV1
  ? InferBodyFromSchema<InferSchema<TBodySchema, 'input'>, TCodecs, TConsumes>
  : InferRequestBody<TCodecs, TConsumes>;

// A side that writes the response hands over the shape that goes on the response, which is the
// schema's input. A side that reads one gets the schema's output, since that is what validating
// the response shape produces.
type SchemaSideFor<TRole extends CodecRoles> = TRole extends 'serialize' ? 'input' : 'output';

type InferResponseInner<
  TResponseSchema extends StandardSchemaV1,
  TRole extends CodecRoles,
  TCodecs extends readonly AnyCodec[],
  TMimeTypes extends string,
  // Asserts that the `response` schema's input is accepted by every codec matching the `produces`
  // mime types. Returns `never` if so, or the mime types if not, which go into the error message.
  // _Always_ the input here, as that is the data shape in the response.
  TMismatch = MimesIncompatibleWithSchema<
    InferSchema<TResponseSchema, 'input'>,
    TCodecs,
    TMimeTypes,
    TRole
  >,
> = [TMismatch] extends [never]
  ? InferSchema<TResponseSchema, SchemaSideFor<TRole>>
  : ResponseSchemaIsIncompatibleWithCodec<TMismatch & string>;

/**
 * Returns the response type of the endpoint. Since `produces` is an array, with no schema provided
 * this resolves to a union of all codecs' output types. If a schema is provided, the type is
 * narrowed to the schema's output, as long as all of the schemas are capable of decoding into that
 * shape.
 */
export type InferResponse<
  TResponseSchema extends StandardSchemaV1 | undefined,
  // `serialize` when a handler returns data for a response, `deserialize` when the caller is
  // reading that data from the handler's response.
  TRole extends CodecRoles,
  TCodecs extends readonly AnyCodec[],
  TMimeTypes extends string,
> = TResponseSchema extends StandardSchemaV1
  ? InferResponseInner<TResponseSchema, TRole, TCodecs, TMimeTypes>
  : // Check if the mime type(s) were widened. Non-distributive otherwise it would always return
    // an error since a the check would distribute over a valid string union, which would pass.
    // Without the check, a widened mime would match every codec, giving the wrong return type.
    [string] extends [TMimeTypes]
    ? MimeTypesMustBeLiteral
    : {
        // Map over `TMimeTypes` as it's a union. Essentially reimplementing distributivity.
        readonly [TMimeType in TMimeTypes]: InferResponseBody<TCodecs, TMimeType, TRole>;
      }[TMimeTypes];

/**
 * What a network request resolves to. Used in the one-off fetch, a route call's return value,
 * and a handler's return value.
 *
 * The role is the only difference between the usages. A caller reading a response gets the
 * schema's output, while a handler creating the response gets its input.
 */
export type CallResult<
  TPassthrough extends boolean,
  TResponseSchema extends StandardSchemaV1 | undefined,
  TCodecs extends readonly AnyCodec[],
  TMimeTypes extends string,
  TRole extends CodecRoles = 'deserialize',
> = TPassthrough extends true
  ? // A passthrough call returns the response itself, as nothing gets decoded for it to return.
    Response
  : InferResponse<TResponseSchema, TRole, TCodecs, TMimeTypes>;

export type BodyType<TMethod extends HttpMethods, TBody> =
  IsBodylessMethod<TMethod> extends true
    ? NoProperties
    : {
        /**
         * If `passthrough` is true, this is `BodyInit` as the request is sent as-is, otherwise
         * the type is inferred from the codecs and narrowed by the schema if specificed.
         *
         * If the `method` is `GET` or `HEAD`, this property will not be assignable.
         */
        readonly body?: TBody;
      };

/**
 * Options that are exposed when `passthrough` is not enabled.
 */
export type NonPassthroughOptions<
  TMethod extends HttpMethods = HttpMethods,
  TConsumes extends string = DefaultContentType,
  TProduces extends readonly [string, ...string[]] = readonly [string, ...string[]],
  TResponseSchema extends StandardSchemaV1 | undefined = undefined,
  TBodySchema extends StandardSchemaV1 | undefined = undefined,
  TErrorSchema extends StandardSchemaV1 | undefined = undefined,
  TQuerySchema extends StandardSchemaV1 | undefined = undefined,
> = NegotiationFor<TMethod, TConsumes, TProduces> & {
  /**
   * Schemas for the data crossing the wire, validated in whichever direction they are given.
   *
   * If `passthrough` is enabled this is forbidden. Neither body is read, so there is nothing to
   * validate in either direction.
   */
  readonly schemas: AduceSchemas<TMethod, TBodySchema, TResponseSchema, TQuerySchema, TErrorSchema>;
  /**
   * Defaults to true (throw an AduceError on failure). `.raw()` ignores this and always throws.
   *
   * Setting `passthrough` invalidates this option, as a passthrough route will never throw.
   */
  readonly throw?: boolean;
};

export type AduceOptions<
  TConsumes extends string = DefaultContentType,
  TProduces extends readonly [string, ...string[]] = readonly [string, ...string[]],
  TCodecs extends readonly AnyCodec[] = readonly [],
  TResponseSchema extends StandardSchemaV1 | undefined = undefined,
  TBodySchema extends StandardSchemaV1 | undefined = undefined,
  TErrorSchema extends StandardSchemaV1 | undefined = undefined,
  TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
  TQuerySchema extends StandardSchemaV1 | undefined = undefined,
  TParamsSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
  TPassthrough extends boolean = boolean,
  TPath extends string = string,
  TMethod extends HttpMethods = HttpMethods,
> = AduceRequestInit &
  ParamsOption<TPath, TParamsSerializer> & {
    readonly customFetchImpl?: FetchEsque;
    readonly serializers?: Serializers<TQuerySerializer, TParamsSerializer>;
    readonly plugins?: readonly AducePlugin[];
    readonly baseUrl?: string;
    readonly headers?: HeadersFor<TPassthrough>;
    readonly query?: InferQueryType<TQuerySerializer, TQuerySchema>;
    readonly method: TMethod;
    /**
     * The codecs available to the fetch that it may use to serialize the body. This is simply a
     * list of available codecs, it does not determine the chosen codec. The codec chosen depends
     * on the mime type of `{@link ContentNegotiation.consumes}`.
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
      } & BodyType<TMethod, BodyInit>
    : {
        readonly passthrough?: false;
      } & NonPassthroughOptions<
        TMethod,
        TConsumes,
        TProduces,
        TResponseSchema,
        TBodySchema,
        TErrorSchema,
        TQuerySchema
      > &
        BodyType<TMethod, InferBody<TBodySchema, TCodecs, TConsumes>>);
