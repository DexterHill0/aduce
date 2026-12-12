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
  RouteMimesWithoutCodec,
  RouteProduces,
  RouteQuerySchema,
  RouteResponseSchema,
  SchemaRoute,
  StandardSchemaV1,
} from '@aduce/aduce';
import {
  AduceError,
  type AduceErrorBody,
  defaultQuerySerializer,
  HttpHeader,
  HttpStatus,
  mergeHeaders,
} from '@aduce/aduce';
import { resolveAccept } from './accept';
import type { AllowsEmptyResponse, HandlerResponse } from './body';
import { createResponseContext, decodeRequestBody, encodeResponseBody } from './body';
import type { RouteValidationField } from './errors';
import { RouteError, RouteValidationError } from './errors';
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
 * The compile error to return in place of a handler, or `never` when the route's schemas and its
 * codecs agree.
 *
 * A mime with no codec is reported before either schema check. The two failures are separate: a mime
 * nothing can encode is always a mistake, where a schema that one of several codecs cannot carry is
 * recoverable by naming a different mime.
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

export type RouteHandlerOptions<TCodecs extends readonly AnyCodec[] = readonly []> = {
  readonly codecs?: TCodecs;

  readonly querySerializer?: AnyQuerySerializer;

  readonly toErrorResponse?: (
    error: unknown,
    init: ErrorResponseInit,
  ) => Response | Promise<Response>;
};

export type ErrorResponseInit = {
  readonly status: HttpStatuses;
  readonly headers: Headers;
};

/**
 * The message for a failure the API gave no payload for.
 */
const nameOf = (error: unknown, status: HttpStatuses): string => {
  // The status text only describes the status being answered with.
  if (error instanceof AduceError && error.statusText !== '' && error.status === status) {
    return error.statusText;
  }

  return error instanceof Error ? error.message : 'Request failed.';
};

/**
 * The payload the route's `error` schema parsed, untouched, or `AduceErrorBody` for any other
 * failure.
 */
export const toErrorResponseBody = (error: unknown, status: HttpStatuses): unknown => {
  const parsed = error instanceof AduceError ? error.details : undefined;

  if (parsed !== undefined && parsed !== null) {
    return parsed;
  }

  return {
    message: nameOf(error, status),
    details: error instanceof RouteError ? error.details : null,
  } satisfies AduceErrorBody;
};

const defaultErrorResponse = (error: unknown, init: ErrorResponseInit): Response =>
  Response.json(toErrorResponseBody(error, init.status), {
    status: init.status,
    headers: init.headers,
  });

const MAX_STATUS = 599;

/**
 * A failed call keeps the status it failed with, so an upstream `401` is not reported as a `500`.
 */
const statusOf = (error: unknown): HttpStatuses => {
  if (error instanceof RouteError) {
    return error.status;
  }

  // Only a failing status is kept. A response schema rejecting a `200` would otherwise answer the
  // failure as a success.
  if (
    error instanceof AduceError &&
    error.status >= HttpStatus.BadRequest &&
    error.status <= MAX_STATUS
  ) {
    return error.status as HttpStatuses;
  }

  return HttpStatus.InternalServerError;
};

export const respondToError = async (
  error: unknown,
  headers: Headers,
  toErrorResponse: RouteHandlerOptions['toErrorResponse'],
  requestId?: string,
): Promise<Response> => {
  if (requestId !== undefined) {
    headers.set(HttpHeader.RequestId, requestId);
  }

  const response = await (toErrorResponse ?? defaultErrorResponse)(error, {
    status: statusOf(error),
    headers,
  });

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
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

/** A caller's own id is kept, so one id covers every hop of a request. */
const requestIdOf = (request: Request): string =>
  request.headers.get(HttpHeader.RequestId) ?? globalThis.crypto.randomUUID();

const passthroughHandler = (
  run: AnyRun,
  toErrorResponse: RouteHandlerOptions['toErrorResponse'],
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
  toErrorResponse: RouteHandlerOptions['toErrorResponse'],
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
  const TCodecs extends readonly AnyCodec[] = readonly [],
>(
  route: TRoute,
  run: (args: HandlerArgs<TRoute, TCodecs>) => Promise<HandlerResult<TRoute>>,
  options: RouteHandlerOptions<TCodecs> = {},
): [RouteCodecsIncompatible<TRoute, TCodecs>] extends [never]
  ? RequestHandler
  : RouteCodecsIncompatible<TRoute, TCodecs> => {
  const anyRun = run as unknown as AnyRun;

  const handler = route.passthrough
    ? passthroughHandler(anyRun, options.toErrorResponse)
    : schemaHandler(route, anyRun, options, options.toErrorResponse);

  return handler as [RouteCodecsIncompatible<TRoute, TCodecs>] extends [never]
    ? RequestHandler
    : RouteCodecsIncompatible<TRoute, TCodecs>;
};
