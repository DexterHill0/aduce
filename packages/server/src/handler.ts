import type {
  AnyCodec,
  AnyQuerySerializer,
  AnyRoute,
  CompileError,
  HttpStatuses,
  InferPathParamRecord,
  InferSchema,
  PassthroughRoute,
  RouteBodySchema,
  RouteConsumes,
  RouteErrorSchema,
  RouteMimesRefusal,
  RouteProduces,
  RouteQuerySchema,
  RouteResponseSchema,
  SchemaRoute,
  StandardSchemaV1,
} from '@aduce/aduce';
import { defaultQuerySerializer, generateRequestId, HttpHeader, mergeHeaders } from '@aduce/aduce';
import type {
  BodySchemaIsIncompatibleWithCodec,
  MimesMismatchingSchema,
  ResponseSchemaIsIncompatibleWithCodec,
} from '@/codecs/resolve';
import type { OrError, Prettify } from '@/utils/types';
import { resolveAccept } from './accept';
import type { AllowsEmptyResponse, HandlerResponse } from './body';
import { createResponseContext, decodeRequestBody, encodeResponseBody } from './body';
import type { RouteErrorInfo, RouteValidationField } from './errors';
import { RouteValidationError, toRouteErrorInfo } from './errors';
import type { EmptyResponse, Representation } from './representation';
import { withRequestId } from './requestId';

type HandlerParams<TPath extends string> = InferPathParamRecord<string, TPath>;

/**
 * Identifies the request in log lines, and is sent back on a failure as `x-request-id`.
 */
type RequestIdArg = { readonly requestId: string };

export type HandlerArgs<
  TRoute extends AnyRoute,
  TCodecs extends readonly AnyCodec[] = readonly [],
> = TRoute extends PassthroughRoute
  ? Prettify<
      {
        readonly request: Request;
        readonly params: HandlerParams<TRoute['path']>;
      } & RequestIdArg
    >
  : TRoute extends SchemaRoute
    ? Prettify<
        {
          readonly body: InferSchema<RouteBodySchema<TRoute>, 'output'>;
          readonly query: InferSchema<RouteQuerySchema<TRoute>, 'output'>;
          readonly request: Request;
          readonly params: HandlerParams<TRoute['path']>;
          readonly response: HandlerResponse<TRoute, TCodecs>;
          /**
           * Which of the route's `produces` the request asked for, falling back to the first
           * declared. Pass it to `response.as` to answer what was asked for.
           */
          readonly accept: RouteProduces<TRoute>[number];
        } & RequestIdArg
      >
    : never;

/**
 * What a handler returns. A plain body is not accepted, so every handler names its mime.
 */
export type HandlerResult<TRoute extends AnyRoute> = TRoute extends PassthroughRoute
  ? Response
  : // From `response.as`.
      | Representation<RouteProduces<TRoute>[number]>
      // From `response.empty`, only where the response schema admits no body.
      | (AllowsEmptyResponse<TRoute> extends true ? EmptyResponse : never);

/**
 * The mimes of one negotiation field whose codec cannot carry the schema's input.
 *
 * Always `'serialize'`, as a route's schemas describe the shape sent on the network.
 */
type SchemaMismatch<
  TCodecs extends readonly AnyCodec[],
  TSchema,
  TMimeTypes extends string,
> = MimesMismatchingSchema<InferSchema<TSchema, 'input', never>, TCodecs, TMimeTypes, 'serialize'>;

type ConsumesMismatch<
  TRoute extends SchemaRoute,
  TCodecs extends readonly AnyCodec[],
> = SchemaMismatch<TCodecs, RouteBodySchema<TRoute>, RouteConsumes<TRoute>>;

type ProducesMismatch<
  TRoute extends SchemaRoute,
  TCodecs extends readonly AnyCodec[],
> = SchemaMismatch<TCodecs, RouteResponseSchema<TRoute>, RouteProduces<TRoute>[number]>;

type ProducesRefusal<
  TRoute extends SchemaRoute,
  TCodecs extends readonly AnyCodec[],
  // A parameter, so it resolves once rather than at each use.
  TMismatch = ProducesMismatch<TRoute, TCodecs>,
> =
  // Only when every mime fails. One failing out of several is refused by `response.as` instead.
  [RouteProduces<TRoute>[number]] extends [TMismatch]
    ? ResponseSchemaIsIncompatibleWithCodec<TMismatch & string>
    : never;

type ConsumesRefusal<
  TRoute extends SchemaRoute,
  TCodecs extends readonly AnyCodec[],
  TMismatch = ConsumesMismatch<TRoute, TCodecs>,
> = [TMismatch] extends [never]
  ? ProducesRefusal<TRoute, TCodecs>
  : BodySchemaIsIncompatibleWithCodec<TMismatch & string>;

/**
 * Fully validates a route's I/O. It checks that the route's `consumes` and `produces` have associated
 * `codecs` and, if any schemas are set, that their inputs are assignable to the codecs `consumes`
 * and `produces` map to.
 */
export type RouteCodecsRefusal<
  TRoute extends AnyRoute,
  TCodecs extends readonly AnyCodec[],
  TMissing = RouteMimesRefusal<TRoute, TCodecs>,
> = OrError<TMissing, TRoute extends SchemaRoute ? ConsumesRefusal<TRoute, TCodecs> : never>;

export type ErrorBodyIsIncompatibleWithSchema =
  CompileError<"The type `toErrorResponse` returns is not accepted by this route's `error` schema. Either widen the schema, or change the return type.">;

type ErrorBodyMismatch<TRoute extends AnyRoute, TErrorBody> =
  RouteErrorSchema<TRoute> extends StandardSchemaV1
    ? // If the return type of `toErrorResponse` is assignable to the schema's input, return never.
      [TErrorBody] extends [InferSchema<RouteErrorSchema<TRoute>, 'input'>]
      ? never
      : // Otherwise, return a compile error.
        ErrorBodyIsIncompatibleWithSchema
    : never;

/**
 * The compile error to return in place of a handler, or `never` when the route is fully validated.
 */
export type RouteHandlerRefusal<
  TRoute extends AnyRoute,
  TCodecs extends readonly AnyCodec[],
  TErrorBody,
  TCodecsIncompatible = RouteCodecsRefusal<TRoute, TCodecs>,
> = OrError<TCodecsIncompatible, ErrorBodyMismatch<TRoute, TErrorBody>>;

/**
 * What one route sets for itself.
 */
export type RouteHandlerOptions<TCodecs extends readonly AnyCodec[] = readonly []> = {
  readonly codecs?: TCodecs;

  readonly querySerializer?: AnyQuerySerializer;
};

/**
 * What every route handler shares. The error mapper is required, as Aduce defines no error shape of its
 * own.
 */
export type RouteHandlersConfig<TErrorBody> = {
  readonly toErrorResponse: ToErrorResponse<TErrorBody>;

  readonly onRequestComplete?: OnRequestComplete;
};

/**
 * Everything a request handler needs. Contains a route's own options, plus the shared config that
 * `createRouteHandlers` supplies.
 */
export type RequestHandlerOptions<
  TCodecs extends readonly AnyCodec[],
  TErrorBody,
> = RouteHandlerOptions<TCodecs> & RouteHandlersConfig<TErrorBody>;

/**
 * Turns a failure into the payload a client receives.
 *
 * Every field of `RouteErrorInfo` is safe to send. It's recommended to keep `requestId` in the
 * payload, so a client can quote it against a log line to match the two requests. Every response
 * carries it in `x-request-id` as well, which a browser's network pane shows and a payload does not.
 *
 * ```ts
 * const toErrorResponse: ToErrorResponse<ApiError> = (error, { requestId }) => ({
 *   status: error.status,
 *   body:
 *     error.kind === 'validation'
 *       ? { kind: error.kind, message: error.message, requestId, issues: error.issues }
 *       : { kind: error.kind, message: error.message, requestId },
 * });
 * ```
 */
export type ToErrorResponse<TBody> = (
  error: RouteErrorInfo,
  init: ErrorResponseInit,
) => ErrorResponse<TBody> | Promise<ErrorResponse<TBody>>;

export type ErrorResponseInit = {
  readonly requestId: string;
  /**
   * What the handler set on `response.headers` before it failed. `x-request-id` is added after this
   * returns, so setting it here has no effect.
   */
  readonly headers: Headers;
};

export type ErrorResponse<TBody> = {
  readonly status: HttpStatuses;
  readonly headers?: HeadersInit;
  readonly body: TBody;
};

/**
 * What one inbound request amounted to.
 */
export type RequestCompleteContext = {
  readonly request: Request;
  readonly requestId: string;
  readonly status: number;
  readonly durationMs: number;
} & (
  | { readonly error?: never; readonly cause?: never }
  | { readonly error: RouteErrorInfo; readonly cause: unknown }
);

/**
 * Reports one inbound request, once, after it has been answered.
 *
 * It cannot change the response and cannot fail the request. Its own failure is reported on the
 * console and otherwise ignored.
 */
export type OnRequestComplete = (context: RequestCompleteContext) => void | Promise<void>;

export const respondToError = async <TErrorBody>(
  error: RouteErrorInfo,
  headers: Headers,
  toErrorResponse: ToErrorResponse<TErrorBody>,
  requestId: string,
): Promise<Response> => {
  const response = await toErrorResponse(error, { requestId, headers });

  // Always JSON, as `decodeErrorResponseBody` reads an error with any installed codec rather than
  // the route's `produces`, and every client has the JSON as a default.
  return Response.json(response.body, {
    status: response.status,
    headers: mergeHeaders(headers, response.headers),
  });
};

const validateField = async (
  schema: StandardSchemaV1 | undefined,
  value: unknown,
  field: RouteValidationField,
): Promise<unknown> => {
  if (!schema) {
    return value;
  }

  const result = await schema['~standard'].validate(value);

  if (result.issues) {
    throw new RouteValidationError(field, result.issues);
  }

  return result.value;
};

export type RequestHandler = (
  request: Request,
  params: Record<string, string>,
) => Promise<Response>;

type ErasedHandler = (args: Record<string, unknown>) => Promise<unknown>;

/**
 * A caller's own id is kept, so one id covers every stage of a request.
 */
const requestIdOf = (request: Request): string =>
  request.headers.get(HttpHeader.RequestId) ?? generateRequestId();

type ResolvedConfig = {
  readonly toErrorResponse: ToErrorResponse<unknown>;
  readonly onRequestComplete: OnRequestComplete | undefined;
};

/**
 * Tags a response with the id its log lines carry, so a client can quote one against the other.
 */
const withRequestIdHeader = (response: Response, requestId: string): Response => {
  try {
    response.headers.set(HttpHeader.RequestId, requestId);

    return response;
  } catch {
    // Immutable headers, which a response forwarded from `fetch` or built by `Response.redirect`
    // has and nothing can test for. Rebuilding every response instead would flatten a
    // `NextResponse` into a plain one and lose its cookie handling.
    const headers = new Headers(response.headers);

    headers.set(HttpHeader.RequestId, requestId);

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }
};

// Prints time only to two decimal places, as `performance.now()` is microsecond precision.
const elapsedMs = (startTime: number): number =>
  Math.round((globalThis.performance.now() - startTime) * 100) / 100;

/**
 * Answers a failure through the error mapper and reports the outcome once.
 */
const runScoped = async (
  request: Request,
  requestId: string,
  errorHeaders: Headers,
  { toErrorResponse, onRequestComplete }: ResolvedConfig,
  run: () => Promise<Response>,
): Promise<Response> => {
  const startTime = globalThis.performance.now();

  const report = async (context: Omit<RequestCompleteContext, 'request' | 'requestId'>) => {
    if (!onRequestComplete) {
      return;
    }

    try {
      await onRequestComplete({ ...context, request, requestId } as RequestCompleteContext);
    } catch (reportError) {
      console.error('`onRequestComplete` threw:', reportError);
    }
  };

  const durationMs = () => elapsedMs(globalThis.performance.now() - startTime);

  let response: Response;

  try {
    response = withRequestIdHeader(await run(), requestId);
  } catch (thrown) {
    const error = toRouteErrorInfo(thrown);

    try {
      response = withRequestIdHeader(
        await respondToError(error, errorHeaders, toErrorResponse, requestId),
        requestId,
      );
    } catch (mapperError) {
      // The mapper itself failed, so there is no shape left to answer with. Report it and let the
      // host deal with the throw, rather than inventing a body the route never declared.
      await report({ status: error.status, durationMs: durationMs(), error, cause: mapperError });

      throw mapperError;
    }

    await report({ status: response.status, durationMs: durationMs(), error, cause: thrown });

    return response;
  }

  await report({ status: response.status, durationMs: durationMs() });

  return response;
};

const runRequest = (
  request: Request,
  requestId: string,
  errorHeaders: Headers,
  config: ResolvedConfig,
  run: () => Promise<Response>,
): Promise<Response> =>
  withRequestId(requestId, () => runScoped(request, requestId, errorHeaders, config, run));

const passthroughHandler = (run: ErasedHandler, config: ResolvedConfig): RequestHandler => {
  return async (request, params) => {
    const requestId = requestIdOf(request);

    return runRequest(
      request,
      requestId,
      new Headers(),
      config,
      async () => (await run({ request, params, requestId })) as Response,
    );
  };
};

const schemaHandler = (
  route: SchemaRoute,
  run: ErasedHandler,
  options: RouteHandlerOptions<readonly AnyCodec[]>,
  config: ResolvedConfig,
): RequestHandler => {
  const querySerializer = options.querySerializer ?? defaultQuerySerializer;

  return async (request, params) => {
    const response = createResponseContext();
    const requestId = requestIdOf(request);

    return runRequest(request, requestId, response.headers, config, async () => {
      const { searchParams } = new URL(request.url);

      // Resolved first, so the handler is told what was asked for and an unencodable request fails
      // before it runs.
      const accept = resolveAccept(request.headers.get(HttpHeader.Accept), route.produces);

      const query = await validateField(
        route.schemas?.query,
        querySerializer.decode(searchParams),
        'query',
      );
      const decoded = await decodeRequestBody(request, options.codecs, route.consumes);
      const body = await validateField(route.schemas?.body, decoded, 'body');

      const result = await run({
        query,
        body,
        params,
        request,
        response,
        requestId,
        accept,
      });

      return await encodeResponseBody(result, options.codecs, route.produces, response);
    });
  };
};

/**
 * The runnable handler, or the compile error explaining why the route was refused.
 */
type RequestHandlerOrError<
  TRoute extends AnyRoute,
  TCodecs extends readonly AnyCodec[],
  TErrorBody,
> = OrError<RouteHandlerRefusal<TRoute, TCodecs, TErrorBody>, RequestHandler>;

export const createRequestHandler = <
  const TRoute extends AnyRoute,
  TErrorBody,
  const TCodecs extends readonly AnyCodec[] = readonly [],
>(
  route: TRoute,
  run: (args: HandlerArgs<TRoute, TCodecs>) => Promise<HandlerResult<TRoute>>,
  options: RequestHandlerOptions<TCodecs, TErrorBody>,
): RequestHandlerOrError<TRoute, TCodecs, TErrorBody> => {
  const anyRun = run as unknown as ErasedHandler;
  const config: ResolvedConfig = {
    toErrorResponse: options.toErrorResponse as ToErrorResponse<unknown>,
    onRequestComplete: options.onRequestComplete,
  };

  const handler = route.passthrough
    ? passthroughHandler(anyRun, config)
    : schemaHandler(route, anyRun, options, config);

  return handler as RequestHandlerOrError<TRoute, TCodecs, TErrorBody>;
};
