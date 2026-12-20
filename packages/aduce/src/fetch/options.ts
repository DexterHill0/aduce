import type { AnyCodec } from '../codecs/types';
import type { DefaultContentType } from '../http/content-type';
import type { HttpMethods } from '../http/method';
import type { FailureStatuses } from '../http/status';
import type { FetchPlugin } from '../plugins/types';
import type { DefaultParamsSerializer } from '../serializers/params';
import type { DefaultQuerySerializer } from '../serializers/query';
import type {
  AnyParamsSerializer,
  AnyQuerySerializer,
  InferQueryType,
  ParamsOption,
  Serializers,
} from '../serializers/types';
import type { StandardSchemaV1 } from '../standard-schema';
import type { HeadersFor, NegotiationFor, Produces } from './negotiation';
import type { BodyType, InferCallBody, SchemasFor } from './schemas';

export type FetchEsque = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/**
 * Which statuses a call returns rather than throwing on, either as a list or `true` for every
 * failure status.
 */
export type CaptureOption =
  | readonly (
      | FailureStatuses
      // `(number & {})` keeps the named statuses in intellisense while allowing arbitrary statuses too
      | (number & {})
    )[]
  | true;

/**
 * The fetch config. Contains everything in `RequestInit`, except the fields Aduce controls.
 */
export type RequestInitOptions = Readonly<Omit<RequestInit, 'body' | 'headers' | 'method'>> & {
  readonly duplex?: 'full' | 'half';
};

/**
 * Options that are exposed when `passthrough` is not enabled.
 */
type NonPassthroughOptions<
  TMethod extends HttpMethods = HttpMethods,
  TConsumes extends string = DefaultContentType,
  TProduces extends Produces = Produces,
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
  readonly schemas?: SchemasFor<TMethod, TBodySchema, TResponseSchema, TQuerySchema, TErrorSchema>;
  /**
   * The statuses that arrive in the envelope's `error` instead of being thrown. Nothing is
   * captured by default, so every failure throws.
   *
   * Capture matches on the status a server responeded with, so a network failure, an abort, and a
   * response that did not match its `response` schema always throw. If these errors need to be
   * captured, the fetch should be wrapped in a try/catch.
   *
   * Setting `passthrough` invalidates this option, as a passthrough relays every status already.
   */
  readonly capture?: CaptureOption;
};

export type RequestOptions<
  TConsumes extends string = DefaultContentType,
  TProduces extends Produces = Produces,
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
> = RequestInitOptions &
  ParamsOption<TPath, TParamsSerializer> & {
    readonly customFetchImpl?: FetchEsque;
    readonly serializers?: Serializers<TQuerySerializer, TParamsSerializer>;
    readonly plugins?: readonly FetchPlugin[];
    readonly baseUrl?: string;
    /**
     * Add a useful name for this request that a logger may print.
     */
    readonly label?: string;
    /**
     * `Content-Type` and `Accept` are refused, as `consumes` and `produces` may declare those.
     * This only applies for literal header keys. Any header keys that are plain widened strings
     * will not get this check, however, they will be ignored, so it is not recommended to set
     * them.
     */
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
         * Passes through both bodies without reading. The envelope's `data` is the unread body
         * stream.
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
        BodyType<TMethod, InferCallBody<TBodySchema, TCodecs, TConsumes>>);
