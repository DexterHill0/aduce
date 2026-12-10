import type {
  AnyCodec,
  AnyRoute,
  CallResult,
  Codec,
  CodecSerializeContext,
  CompileError,
  HttpStatuses,
  InferSchema,
  RouteProduces,
  RouteResponseSchema,
} from '@aduce/aduce';
import {
  BODYLESS_STATUS,
  DEFAULT_CONSUMES,
  DEFAULT_PRODUCES,
  findCodecForMime,
  getMimeType,
  HttpHeader,
  HttpStatus,
  isBodylessMethod,
  isBodylessStatus,
} from '@aduce/aduce';

import {
  MalformedBodyError,
  NotAcceptableError,
  RouteError,
  UnsupportedMediaTypeError,
} from './errors';
import type { ResponseHeaders } from './headers';
import type { EmptyResponse, Representation } from './representation';
import { emptyResponse, representationOf, toRepresentation } from './representation';

/**
 * An empty POST request's `body` is still a `ReadableStream`, so simply checking if the body
 * is null is not enough, so we also check for the lack of the `Content-Type` header.
 */
const hasBody = (request: Request): boolean =>
  !isBodylessMethod(request.method) &&
  request.body !== null &&
  request.headers.get(HttpHeader.ContentType) !== null;

export const decodeRequestBody = async (
  request: Request,
  codecs: readonly AnyCodec[] | undefined,
  consumes: string | undefined,
): Promise<unknown> => {
  if (!hasBody(request)) {
    return undefined;
  }

  const mimeType = getMimeType(request.headers.get(HttpHeader.ContentType));
  const expected = consumes ?? DEFAULT_CONSUMES;

  if (mimeType !== expected) {
    throw new UnsupportedMediaTypeError(mimeType);
  }

  const codec = findCodecForMime(codecs, mimeType);

  if (!codec) {
    throw new UnsupportedMediaTypeError(mimeType);
  }

  try {
    return await codec.deserialize(request);
  } catch (error) {
    if (error instanceof RouteError) {
      throw error;
    }

    throw new MalformedBodyError(mimeType, error);
  }
};

/**
 * The body `response.as` takes for one mime: the response schema's input where the route declares
 * one, and otherwise whatever that mime's codec serializes.
 */
type RepresentationBody<
  TRoute extends AnyRoute,
  TCodecs extends readonly AnyCodec[],
  TMimeType extends string,
> = CallResult<false, RouteResponseSchema<TRoute>, TCodecs, TMimeType, 'serialize'>;

export type RouteResponseIsNotEmpty =
  CompileError<'The response schema of this route does not accept an empty body, so a caller would be handed `undefined` typed as that schema. Add `undefined` to the schema, or use `voidSchema()` for a route that never has a body.'>;

/**
 * Whether a handler may answer with no body.
 */
export type AllowsEmptyResponse<TRoute extends AnyRoute> =
  // A caller receives `undefined` for a 204, so the schema's output must admit it. With no schema
  // `InferSchema` falls back to `undefined`, which does.
  undefined extends InferSchema<RouteResponseSchema<TRoute>, 'output'> ? true : false;

/**
 * What a handler writes the response through, typed by the route and its codecs.
 */
export type HandlerResponse<
  TRoute extends AnyRoute = AnyRoute,
  TCodecs extends readonly AnyCodec[] = readonly [],
> = {
  readonly headers: ResponseHeaders;
  readonly setStatus: (status: HttpStatuses) => void;
  /**
   * Pairs the body with the one of the route's `produces` it is encoded as. The handler returns the
   * result, so the mime and the body it describes cannot be separated.
   *
   * A mime given as a union checks the body against the union of those codecs' bodies.
   */
  readonly as: <const TMimeType extends RouteProduces<TRoute>[number]>(
    mimeType: TMimeType,
    body: RepresentationBody<TRoute, TCodecs, TMimeType>,
  ) => Representation<TMimeType, RepresentationBody<TRoute, TCodecs, TMimeType>>;
  /**
   * Answers with no body, as a 204, or a 205 if `setStatus` named it. Any other status fails the
   * response.
   */
  readonly empty: AllowsEmptyResponse<TRoute> extends true
    ? () => EmptyResponse
    : RouteResponseIsNotEmpty;
};

/**
 * The untyped `HandlerResponse` the executor builds, plus `getStatus` to read the status back.
 */
export type ResponseContext = {
  readonly headers: Headers;
  readonly setStatus: (status: HttpStatuses) => void;
  readonly as: <const TMimeType extends string, TBody>(
    mimeType: TMimeType,
    body: TBody,
  ) => Representation<TMimeType, TBody>;
  readonly empty: () => EmptyResponse;
  readonly getStatus: () => HttpStatuses | undefined;
};

export const createResponseContext = (): ResponseContext => {
  let status: HttpStatuses | undefined;

  return {
    headers: new Headers(),
    setStatus: (next: HttpStatuses) => {
      status = next;
    },
    as: representationOf,
    empty: emptyResponse,
    getStatus: () => status,
  };
};

const serializeWith = async (
  codec: AnyCodec,
  body: unknown,
  context: CodecSerializeContext,
): Promise<BodyInit> => {
  const serialize = (codec as Codec<unknown>).serialize;

  return serialize(body, context);
};

/**
 * Writes a handler's answer as a response.
 */
export const encodeResponseBody = async (
  value: unknown,
  acceptedMimeType: string,
  codecs: readonly AnyCodec[] | undefined,
  produces: readonly string[] | undefined,
  context: ResponseContext,
): Promise<Response> => {
  const declared = produces ?? DEFAULT_PRODUCES;
  const { mimeType, body } = toRepresentation(value);

  // Only `undefined` is empty, as a codec can encode `null`.
  if (body === undefined) {
    const status = context.getStatus() ?? BODYLESS_STATUS.NoContent;

    // A caller decodes a body for every status but these.
    if (!isBodylessStatus(status)) {
      throw new RouteError(
        `A handler answered with no body under status ${status}, which promises one. Use \`setStatus\` with 204 or 205, or leave it unset.`,
        HttpStatus.InternalServerError,
      );
    }

    return new Response(null, { status, headers: context.headers });
  }

  // A mime is only missing once the types are erased.
  const chosen = mimeType ?? acceptedMimeType;

  if (!declared.includes(chosen)) {
    throw new RouteError(
      `A handler chose "${chosen}", which this route does not declare in \`produces\`.`,
      HttpStatus.InternalServerError,
    );
  }

  const codec = findCodecForMime(codecs, chosen);

  if (!codec) {
    throw new NotAcceptableError(chosen);
  }

  const headers = new Headers(context.headers);

  headers.set(HttpHeader.ContentType, chosen);

  return new Response(await serializeWith(codec, body, { headers }), {
    status: context.getStatus() ?? HttpStatus.Ok,
    headers,
  });
};
