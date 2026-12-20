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
  ShownError,
} from '@aduce/aduce';
import {
  BODYLESS_STATUS,
  DEFAULT_CONSUMES,
  DEFAULT_PRODUCES,
  dropHeaders,
  findCodecForMime,
  getMimeType,
  HttpHeader,
  HttpStatus,
  isBodylessMethod,
  isBodylessStatus,
} from '@aduce/aduce';

import { MalformedBodyError, RouteError, UnsupportedMediaTypeError } from './errors';
import type { ResponseHeaders } from './headers';
import { FORBIDDEN_RESPONSE_HEADERS } from './headers';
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
  const consumedMimeType = consumes ?? DEFAULT_CONSUMES;

  if (mimeType !== consumedMimeType) {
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
 * The body `response.as` takes for one mime. Either the response schema's input (if one is
 * defined), otherwise whatever that mime's codec serializes.
 */
type RepresentationBody<
  TRoute extends AnyRoute,
  TCodecs extends readonly AnyCodec[],
  TMimeType extends string,
> = Exclude<
  CallResult<false, RouteResponseSchema<TRoute>, TCodecs, TMimeType, 'serialize'>,
  // No codec can encode an absent body, so a schema admitting one is answered with `empty` instead.
  // `null` stays, as that is a value a codec can write.
  undefined
>;

export type RouteResponseIsNotEmpty =
  CompileError<'The response schema of this route does not accept an empty body. Add `undefined` to the schema, or use `voidSchema()` for a route that never has a body.'>;

/**
 * Whether a handler may answer with no body.
 */
export type AllowsEmptyResponse<TRoute extends AnyRoute> =
  // A caller receives `undefined` for a 204, so the schema's output must allow it. With no schema
  // `InferSchema` falls back to `undefined`, which does.
  undefined extends InferSchema<RouteResponseSchema<TRoute>, 'output'> ? true : false;

/**
 * What a handler writes the response through, typed by the route and its codecs.
 */
export type HandlerResponse<
  TRoute extends AnyRoute = AnyRoute,
  TCodecs extends readonly AnyCodec[] = readonly [],
> = {
  /**
   * `Content-Type` is refused, as `response.as` controls the mime. If a non-literal mime type
   * is used, the compiletime check is skipped, but the header will still be ignored and
   * instead overridden by the mime type in response.as`.
   */
  readonly headers: ResponseHeaders;
  readonly setStatus: (status: HttpStatuses) => void;
  /**
   * Pairs the body with the one of the route's mime types in `produces`. The handler must return the
   * result.
   *
   * Passing the `accept` argument is the usual form, and its type is the whole of `produces`, as
   * which mime it holds is only known at runtime. The body is therefore checked against every one
   * of those codecs at once, not just one of them. Where their bodies have nothing in common, test
   * `accept` to narrow it and supply the body for that mime.
   *
   * ```ts
   * if (accept === 'application/json') {
   *   return response.as(accept, { total });
   * }
   *
   * return response.as(accept, csv);
   * ```
   */
  readonly as: <const TMimeType extends RouteProduces<TRoute>[number]>(
    mimeType: TMimeType,
    body: RepresentationBody<TRoute, TCodecs, TMimeType>,
  ) => Representation<TMimeType, RepresentationBody<TRoute, TCodecs, TMimeType>>;
  /**
   * Answers with no body, as a 204, or a 205 if `setStatus` changed it. Any other status fails the
   * response.
   *
   * This can only be called if the response schema allows `undefined` (if a response schema is defined).
   * That is because on the client, where it will actually run the validation against the schema, if
   * `undefined` was not part of the schemas input, then a route handler calling this function would always
   * fail validation.
   */
  readonly empty: AllowsEmptyResponse<TRoute> extends true
    ? () => EmptyResponse
    : ShownError<RouteResponseIsNotEmpty>;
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
  handlerResult: unknown,
  codecs: readonly AnyCodec[] | undefined,
  produces: readonly string[] | undefined,
  context: ResponseContext,
): Promise<Response> => {
  const representation = toRepresentation(handlerResult);

  // An absent mime is `response.empty`, which carries no body either.
  if (representation.mimeType === undefined) {
    const status = context.getStatus() ?? BODYLESS_STATUS.NoContent;

    // A caller decodes a body for every status but these.
    if (!isBodylessStatus(status)) {
      throw new RouteError(
        `A handler answered with no body under status ${status}, which promises one. Use \`setStatus\` with 204 or 205, or leave it unset.`,
        HttpStatus.InternalServerError,
      );
    }

    return new Response(null, {
      status,
      headers: dropHeaders(context.headers, FORBIDDEN_RESPONSE_HEADERS),
    });
  }

  const { mimeType, body } = representation;
  const declaredMimeTypes = produces ?? DEFAULT_PRODUCES;

  if (!declaredMimeTypes.includes(mimeType)) {
    throw new RouteError(
      `A handler chose "${mimeType}", which this route does not declare in \`produces\`.`,
      HttpStatus.InternalServerError,
    );
  }

  const codec = findCodecForMime(codecs, mimeType);

  if (!codec) {
    throw new RouteError(
      `No codec declares "${mimeType}", so this route cannot encode its answer.`,
      HttpStatus.InternalServerError,
    );
  }

  const headers = dropHeaders(context.headers, FORBIDDEN_RESPONSE_HEADERS);

  headers.set(HttpHeader.ContentType, mimeType);

  return new Response(await serializeWith(codec, body, { headers }), {
    status: context.getStatus() ?? HttpStatus.Ok,
    headers,
  });
};
