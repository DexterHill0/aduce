import type { MimeTypesMustBeLiteral } from '../codecs/mime';
import type {
  CodecRoles,
  InferCodecBody,
  InferCodecResponse,
  InferSchemaBody,
  MimesIncompatibleWithSchema,
  ResponseSchemaIsIncompatibleWithCodec,
} from '../codecs/resolve';
import type { AnyCodec } from '../codecs/types';
import type { HttpMethods, IsBodylessMethod } from '../http/method';
import type { InferSchema, StandardSchemaV1 } from '../standard-schema';
import type { NoProperties } from '../utils/types';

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
   * Parsed into `AduceError.details` when a request fails.
   */
  readonly error?: TErrorSchema;
};

/**
 * `body` is dropped for a method that sends none, so declaring one is not merely unused but
 * unassignable.
 */
export type SchemasFor<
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

export type InferCallBody<
  TBodySchema extends StandardSchemaV1 | undefined,
  TCodecs extends readonly AnyCodec[],
  TConsumes extends string,
> = TBodySchema extends StandardSchemaV1
  ? InferSchemaBody<InferSchema<TBodySchema, 'input'>, TCodecs, TConsumes>
  : InferCodecBody<TCodecs, TConsumes>;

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
 * The body of every mime in `produces`, combined for the side reading or writing it.
 */
type CodecResponsesFor<
  TCodecs extends readonly AnyCodec[],
  TMimeTypes extends string,
  TRole extends CodecRoles,
> =
  // One function per mime, taking and returning that mime's body. A union inside one codec's body,
  // such as JSON's, is then a single inference candidate and stays whole.
  {
    readonly [TMimeType in TMimeTypes]: (
      body: InferCodecResponse<TCodecs, TMimeType, TRole>,
    ) => InferCodecResponse<TCodecs, TMimeType, TRole>;
  }[TMimeTypes] extends (body: infer TWritten) => infer TRead
    ? TRole extends 'serialize'
      ? // Inferred from a parameter, so the bodies intersect. `Accept` may pick any mime, so a
        // written body must satisfy all of them.
        TWritten
      : // Inferred from a return, so the bodies union. A read body is whichever mime arrived.
        TRead
    : never;

/**
 * Returns the response type of the endpoint. Since `produces` is an array, with no schema provided
 * this resolves from all the matching codecs' types. If a schema is provided, the type is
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
    : CodecResponsesFor<TCodecs, TMimeTypes, TRole>;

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
