import type { MimeTypesMustBeLiteral } from '../codecs/mime';
import type {
  CodecBodyFor,
  CodecRoles,
  InferSchemaBody,
  MimesMismatchingSchema,
  ResponseSchemaIsIncompatibleWithCodec,
} from '../codecs/resolve';
import type { AnyCodec } from '../codecs/types';
import type { HttpMethods, IsBodylessMethod } from '../http/method';
import type { InferSchema, StandardSchemaV1 } from '../standard-schema';
import type { CompileError, IsCompileError, ShownError } from '../utils/compile-error';
import type { NoProperties } from '../utils/types';

/**
 * The schemas for all the data in a network request.
 *
 * A schema is validated by whichever side receives what it describes, so each one runs once per
 * request rather than twice on the request and the response. Its input is therefore the shape on
 * the network and its output is what the receiving side reads, which is why a transform applies
 * only to the reader.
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
  : // With no schema the body is whatever the `consumes` codec writes.
    CodecBodyFor<TCodecs, TConsumes, 'serialize'>;

// A side that writes the response hands over the shape that goes on the response, which is the
// schema's input. A side that reads one gets the schema's output, since that is what validating
// the response shape produces.
type SchemaSideFor<TRole extends CodecRoles> = TRole extends 'serialize' ? 'input' : 'output';

type SchemaResponseOrError<
  TResponseSchema extends StandardSchemaV1,
  TRole extends CodecRoles,
  TCodecs extends readonly AnyCodec[],
  TMimeTypes extends string,
  // Asserts that the `response` schema's input is accepted by every codec matching the `produces`
  // mime types. Returns `never` if so, or the mime types if not, which go into the error message.
  // _Always_ the input here, as that is the data shape in the response.
  TMismatch = MimesMismatchingSchema<
    InferSchema<TResponseSchema, 'input'>,
    TCodecs,
    TMimeTypes,
    TRole
  >,
> = [TMismatch] extends [never]
  ? InferSchema<TResponseSchema, SchemaSideFor<TRole>>
  : ShownError<ResponseSchemaIsIncompatibleWithCodec<TMismatch & string>>;

export type MimeBodiesCannotBeShared<TMimeTypes extends string> =
  CompileError<`The codecs for "${TMimeTypes}" share no common body shape, so no single value can be encoded by whichever of them is chosen at runtime. Narrow the \`accept\` to a single literal, then supply the body for that one type.`>;

/**
 * Returns `true` if a single mime's codec is able to encode the combined intersection of all possible
 * allowed body types from `produces`.
 */
type SomeMimeBodySatisfies<
  TCodecs extends readonly AnyCodec[],
  TMimeTypes extends string,
  TCombined,
> = TMimeTypes extends string
  ? // Boxed, so a body that is itself a union is tested whole rather than per member.
    [CodecBodyFor<TCodecs, TMimeTypes, 'serialize'>] extends [TCombined]
    ? true
    : never
  : never;

/**
 * Returns `TWritten` when a body can be written for every mime at once, and the compile error when the
 * codecs have nothing in common.
 */
type WritableBody<TCodecs extends readonly AnyCodec[], TMimeTypes extends string, TWritten> =
  // An unresolved codec or a widened mime already failed, so report that error first.
  IsCompileError<TWritten> extends true
    ? TWritten
    : [SomeMimeBodySatisfies<TCodecs, TMimeTypes, TWritten>] extends [never]
      ? ShownError<MimeBodiesCannotBeShared<TMimeTypes>>
      : TWritten;

/**
 * The bodies of every mime in `produces`, combined. An intersection for a writer and a union for a
 * reader, as `{@link CallResult}` explains.
 */
type CodecBodiesFor<
  TCodecs extends readonly AnyCodec[],
  TMimeTypes extends string,
  TRole extends CodecRoles,
> =
  // One function per mime, taking what that mime writes and returning what it reads.
  //
  // The function boxes each body, so a codec whose own body is a union (such as JSON's), stays whole.
  // Combining them unboxed would collapse to `never`, because nothing marks which type belongs to a
  // given codec. A tuple boxes as well, but only yields the intersection, where inferring from a
  // function gives both directions at once (inferring an argument returns an intersection and
  // inferring a response type returns a union). This is the same principle behind `UnionToIntersection`.
  {
    readonly [TMimeType in TMimeTypes]: (
      body: CodecBodyFor<TCodecs, TMimeType, 'serialize'>,
    ) => CodecBodyFor<TCodecs, TMimeType, 'deserialize'>;
  }[TMimeTypes] extends (body: infer TWritten) => infer TRead
    ? TRole extends 'serialize'
      ? // A parameter is contravariant, so the bodies intersect. The accept mime can be resolved at
        // runtime, so a body has to be assignable to every type in the intersection so any codec
        // picked is able to handle that body.
        WritableBody<TCodecs, TMimeTypes, TWritten>
      : // A return is covariant, so the union of the bodies.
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
  ? SchemaResponseOrError<TResponseSchema, TRole, TCodecs, TMimeTypes>
  : // Check if the mime type(s) were widened. Non-distributive otherwise it would always return
    // an error since a the check would distribute over a valid string union, which would pass.
    // Without the check, a widened mime would match every codec, giving the wrong return type.
    [string] extends [TMimeTypes]
    ? ShownError<MimeTypesMustBeLiteral>
    : CodecBodiesFor<TCodecs, TMimeTypes, TRole>;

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
  ? // A passthrough body is never read, so it stays the stream that `passthroughCodec` returns.
    // The envelope carries the response alongside it for the status and headers.
    Response['body']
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
