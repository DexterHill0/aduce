import type { AnyCodec, Codec, CodecSerializeContext, HttpStatuses } from '@aduce/aduce';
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
} from '@aduce/aduce';

import { parseAccept } from './accept';
import {
  MalformedBodyError,
  NotAcceptableError,
  RouteError,
  UnsupportedMediaTypeError,
} from './errors';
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

export type HandlerResponse = {
  readonly headers: Headers;
  readonly setStatus: (status: HttpStatuses) => void;
};

export type ResponseContext = HandlerResponse & {
  readonly getStatus: () => HttpStatuses | undefined;
};

export const createResponseContext = (): ResponseContext => {
  let status: HttpStatuses | undefined;

  return {
    headers: new Headers(),
    setStatus: (next: HttpStatuses) => {
      status = next;
    },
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

export const encodeResponseBody = async (
  value: unknown,
  accept: string | null | undefined,
  codecs: readonly AnyCodec[] | undefined,
  produces: readonly string[] | undefined,
  context: ResponseContext,
): Promise<Response> => {
  const declared = produces ?? DEFAULT_PRODUCES;

  if (value === undefined || value === null) {
    return new Response(null, {
      status: context.getStatus() ?? BODYLESS_STATUS.NoContent,
      headers: dropHeaders(context.headers, FORBIDDEN_RESPONSE_HEADERS),
    });
  }

  const requested = parseAccept(accept).filter((mimeType) => declared.includes(mimeType));

  const candidates = requested.length > 0 ? requested : declared.slice(0, 1);

  for (const mimeType of candidates) {
    const codec = findCodecForMime(codecs, mimeType);

    if (codec) {
      const headers = new Headers(context.headers);

  const headers = dropHeaders(context.headers, FORBIDDEN_RESPONSE_HEADERS);

      return new Response(await serializeWith(codec, value, { headers }), {
        status: context.getStatus() ?? HttpStatus.Ok,
        headers,
      });
    }
  }
  headers.set(HttpHeader.ContentType, chosen);

  throw new NotAcceptableError(accept ?? '');
};
