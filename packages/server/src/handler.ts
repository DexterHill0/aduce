import type {
  AnyCodec,
  AnyQuerySerializer,
  AnyRoute,
  CallResult,
  CompileError,
  HttpStatuses,
  InferPathParams,
  InferSchema,
  IsPassthroughRoute,
  MimesIncompatibleWithSchema,
  PassthroughRoute,
  RouteBodySchema,
  RouteConsumes,
  RouteProduces,
  RouteQuerySchema,
  RouteResponseSchema,
  SchemaRoute,
  StandardSchemaV1,
} from '@aduce/aduce';
import { defaultQuerySerializer, HttpHeader, HttpStatus, mergeHeaders } from '@aduce/aduce';
import type { HandlerResponse } from './body';
import { createResponseContext, decodeRequestBody, encodeResponseBody } from './body';
import type { RouteValidationField } from './errors';
import { RouteError, RouteValidationError } from './errors';

type Prettify<T> = { [K in keyof T]: T[K] } & {};

type HandlerParams<TPath extends string> = Record<InferPathParams<TPath>, string>;

export type HandlerArgs<TRoute extends AnyRoute> = TRoute extends PassthroughRoute
  ? Prettify<{ readonly request: Request; readonly params: HandlerParams<TRoute['path']> }>
  : TRoute extends SchemaRoute
    ? Prettify<{
        readonly body: InferSchema<RouteBodySchema<TRoute>, 'output'>;
        readonly query: InferSchema<RouteQuerySchema<TRoute>, 'output'>;
        readonly request: Request;
        readonly params: HandlerParams<TRoute['path']>;
        readonly response: HandlerResponse;
      }>
    : never;

/**
 * `'serialize'` because a handler writes the response, so it returns the schema's input.
 */
export type HandlerResult<
  TRoute extends AnyRoute,
  TCodecs extends readonly AnyCodec[] = readonly [],
> = CallResult<
  IsPassthroughRoute<TRoute>,
  RouteResponseSchema<TRoute>,
  TCodecs,
  RouteProduces<TRoute>[number],
  'serialize'
>;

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

export type RouteCodecsIncompatible<
  TRoute extends AnyRoute,
  TCodecs extends readonly AnyCodec[],
> = TRoute extends SchemaRoute
  ? [ConsumesMismatch<TRoute, TCodecs>] extends [never]
    ? [ProducesMismatch<TRoute, TCodecs>] extends [never]
      ? never
      : RouteResponseIsIncompatibleWithCodec<ProducesMismatch<TRoute, TCodecs> & string>
    : RouteBodyIsIncompatibleWithCodec<ConsumesMismatch<TRoute, TCodecs> & string>
  : never;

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

const defaultErrorResponse = (error: unknown, init: ErrorResponseInit): Response =>
  Response.json(
    { message: error instanceof Error ? error.message : 'Request failed.' },
    { status: init.status, headers: init.headers },
  );

export const respondToError = async (
  error: unknown,
  headers: Headers,
  toErrorResponse: RouteHandlerOptions['toErrorResponse'],
): Promise<Response> => {
  const status = error instanceof RouteError ? error.status : HttpStatus.InternalServerError;

  const response = await (toErrorResponse ?? defaultErrorResponse)(error, { status, headers });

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

const passthroughHandler = (
  run: AnyRun,
  toErrorResponse: RouteHandlerOptions['toErrorResponse'],
): RequestHandler => {
  return async (request, params) => {
    try {
      return (await run({ request, params })) as Response;
    } catch (error) {
      return respondToError(error, new Headers(), toErrorResponse);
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

    try {
      const { searchParams } = new URL(request.url);

      const query = await validateField(
        route.schemas?.query,
        querySerializer.decode(searchParams),
        'query',
      );
      const decoded = await decodeRequestBody(request, options.codecs, route.consumes);
      const body = await validateField(route.schemas?.body, decoded, 'body');

      const result = await run({ query, body, params, request, response });

      return await encodeResponseBody(
        result,
        request.headers.get(HttpHeader.Accept),
        options.codecs,
        route.produces,
        response,
      );
    } catch (error) {
      return respondToError(error, response.headers, toErrorResponse);
    }
  };
};

export const createRequestHandler = <
  const TRoute extends AnyRoute,
  const TCodecs extends readonly AnyCodec[] = readonly [],
>(
  route: TRoute,
  run: (args: HandlerArgs<TRoute>) => Promise<HandlerResult<TRoute, TCodecs>>,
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
