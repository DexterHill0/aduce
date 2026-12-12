import type {
  AnyCodec,
  AnyQuerySerializer,
  AnyRoute,
  CompileError,
  HttpStatuses,
  InferPathParamRecord,
  InferSchema,
  MimesIncompatibleWithSchema,
  PassthroughRoute,
  RouteBodySchema,
  RouteConsumes,
  RouteErrorSchema,
  RouteMimesWithoutCodec,
  RouteProduces,
  RouteQuerySchema,
  RouteResponseSchema,
  SchemaRoute,
  StandardSchemaV1,
} from '@aduce/aduce';
import { defaultQuerySerializer, HttpHeader, mergeHeaders } from '@aduce/aduce';
import { resolveAccept } from './accept';
import type { AllowsEmptyResponse, HandlerResponse } from './body';
import { createResponseContext, decodeRequestBody, encodeResponseBody } from './body';
import type { RouteErrorInfo, RouteValidationField } from './errors';
import { RouteValidationError, toRouteErrorInfo } from './errors';
import type { EmptyResponse, Representation } from './representation';

type Prettify<T> = { [K in keyof T]: T[K] } & {};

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

type ConsumesMismatch<
  TRoute extends SchemaRoute,
  TCodecs extends readonly AnyCodec[],
  TInput = InferSchema<RouteBodySchema<TRoute>, 'input', never>,
> = MimesIncompatibleWithSchema<TInput, TCodecs, RouteConsumes<TRoute>, 'serialize'>;

type ProducesMismatch<
  TRoute extends SchemaRoute,
  TCodecs extends readonly AnyCodec[],
  TInput = InferSchema<RouteResponseSchema<TRoute>, 'input', never>,
> = MimesIncompatibleWithSchema<TInput, TCodecs, RouteProduces<TRoute>[number], 'serialize'>;

export type RouteBodyIsIncompatibleWithCodec<TMimeType extends string> =
  CompileError<`This route's body schema cannot be decoded from "${TMimeType}". Either change \`consumes\`, or change the body schema to match what that codec produces.`>;
export type RouteResponseIsIncompatibleWithCodec<TMimeTypes extends string> =
  CompileError<`This route's response schema cannot be encoded as "${TMimeTypes}". Either drop it from \`produces\`, supply a codec for it, or change the response schema.`>;

type ProducesIncompatible<
  TRoute extends SchemaRoute,
  TCodecs extends readonly AnyCodec[],
  // A parameter, so it resolves once rather than at each use.
  TMismatch = ProducesMismatch<TRoute, TCodecs>,
> =
  // Only when every mime fails. One failing out of several is refused by `response.as` instead.
  [RouteProduces<TRoute>[number]] extends [TMismatch]
    ? RouteResponseIsIncompatibleWithCodec<TMismatch & string>
    : never;

/**
 * Fully validates a route's I/O. It checks that the route's `consumes` and `produces` have associated
 * `codecs` and, if any schemas are set, that their inputs are assignable to the codecs `consumes`
 * and `produces` map to.
 */
export type RouteCodecsIncompatible<
  TRoute extends AnyRoute,
  TCodecs extends readonly AnyCodec[],
  TMissing = RouteMimesWithoutCodec<TRoute, TCodecs>,
> = [TMissing] extends [never]
  ? TRoute extends SchemaRoute
    ? [ConsumesMismatch<TRoute, TCodecs>] extends [never]
      ? ProducesIncompatible<TRoute, TCodecs>
      : RouteBodyIsIncompatibleWithCodec<ConsumesMismatch<TRoute, TCodecs> & string>
    : never
  : TMissing;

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
export type RouteHandlerIncompatible<
  TRoute extends AnyRoute,
  TCodecs extends readonly AnyCodec[],
  TErrorBody,
  TCodecsIncompatible = RouteCodecsIncompatible<TRoute, TCodecs>,
> = [TCodecsIncompatible] extends [never]
  ? ErrorBodyMismatch<TRoute, TErrorBody>
  : TCodecsIncompatible;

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
 * payload, so a client can quote it against a log line to match the two requests. This is
 * set automatically in the `x-request-id` header too.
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
   * What the handler set on `response.headers` before it failed.
   */
  readonly headers: Headers;
};

export type ErrorResponse<TBody> = {
  readonly status: HttpStatuses;
  readonly headers?: HeadersInit;
  readonly body: TBody;
};

export const respondToError = async <TErrorBody>(
  error: unknown,
  headers: Headers,
  toErrorResponse: ToErrorResponse<TErrorBody>,
  requestId: string,
): Promise<Response> => {
  headers.set(HttpHeader.RequestId, requestId);

  const response = await toErrorResponse(toRouteErrorInfo(error), { requestId, headers });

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

type AnyRun = (args: Record<string, unknown>) => Promise<unknown>;

/**
 * A caller's own id is kept, so one id covers every stage of a request.
 */
const requestIdOf = (request: Request): string =>
  request.headers.get(HttpHeader.RequestId) ?? globalThis.crypto.randomUUID();

const passthroughHandler = (
  run: AnyRun,
  toErrorResponse: ToErrorResponse<unknown>,
): RequestHandler => {
  return async (request, params) => {
    const requestId = requestIdOf(request);

    try {
      return (await run({ request, params, requestId })) as Response;
    } catch (error) {
      return respondToError(error, new Headers(), toErrorResponse, requestId);
    }
  };
};

const schemaHandler = (
  route: SchemaRoute,
  run: AnyRun,
  options: RouteHandlerOptions<readonly AnyCodec[]>,
  toErrorResponse: ToErrorResponse<unknown>,
): RequestHandler => {
  const querySerializer = options.querySerializer ?? defaultQuerySerializer;

  return async (request, params) => {
    const response = createResponseContext();
    const requestId = requestIdOf(request);

    try {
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
    } catch (error) {
      return respondToError(error, response.headers, toErrorResponse, requestId);
    }
  };
};

export const createRequestHandler = <
  const TRoute extends AnyRoute,
  TErrorBody,
  const TCodecs extends readonly AnyCodec[] = readonly [],
>(
  route: TRoute,
  run: (args: HandlerArgs<TRoute, TCodecs>) => Promise<HandlerResult<TRoute>>,
  options: RequestHandlerOptions<TCodecs, TErrorBody>,
): [RouteHandlerIncompatible<TRoute, TCodecs, TErrorBody>] extends [never]
  ? RequestHandler
  : RouteHandlerIncompatible<TRoute, TCodecs, TErrorBody> => {
  const anyRun = run as unknown as AnyRun;
  const toErrorResponse = options.toErrorResponse as ToErrorResponse<unknown>;

  const handler = route.passthrough
    ? passthroughHandler(anyRun, toErrorResponse)
    : schemaHandler(route, anyRun, options, toErrorResponse);

  return handler as [RouteHandlerIncompatible<TRoute, TCodecs, TErrorBody>] extends [never]
    ? RequestHandler
    : RouteHandlerIncompatible<TRoute, TCodecs, TErrorBody>;
};
