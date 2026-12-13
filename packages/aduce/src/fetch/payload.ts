import { passthroughCodec } from '../codecs/builtin/passthrough';
import { findCodecForMime, getMimeType } from '../codecs/match';
import type { AnyCodec, Codec, CodecSerializeContext } from '../codecs/types';
import { DEFAULT_CONTENT_TYPE } from '../http/content-type';
import { HttpHeader } from '../http/headers';
import { HttpMethod, type HttpMethods } from '../http/method';
import { isBodylessStatus } from '../http/status';
import type { RequestContext } from '../plugins/context';
import type { StandardSchemaV1 } from '../standard-schema';
import type { AduceErrorKinds } from './errors';
import { AduceError, AduceErrorKind, isAbortError, toAduceError } from './errors';

const serializeWith = async (
  codec: AnyCodec,
  body: unknown,
  context: CodecSerializeContext,
): Promise<BodyInit> => {
  const serialize = (codec as Codec<unknown>).serialize;

  return serialize(body, context);
};

export const hasResponseBody = (response: Response, method: HttpMethods): boolean =>
  method !== HttpMethod.Head && !isBodylessStatus(response.status);

export const validateRequestBody = async (
  body: unknown,
  schema: StandardSchemaV1 | undefined,
): Promise<unknown> => {
  if (!schema) {
    return body;
  }

  const result = await schema['~standard'].validate(body);

  if (result.issues) {
    throw new AduceError('Request body validation failed.', {
      kind: AduceErrorKind.Validation,
      issues: result.issues,
      details: body,
    });
  }

  return result.value;
};

export const buildRequestBody = async (
  body: unknown,
  headers: Headers,
  userCodecs: readonly AnyCodec[],
  consumes: string | undefined,
  passthrough: boolean,
): Promise<BodyInit | null> => {
  if (body === null || body === undefined) {
    return null;
  }

  if (passthrough) {
    return serializeWith(passthroughCodec, body, { headers });
  }

  try {
    if (consumes) {
      headers.set(HttpHeader.ContentType, consumes);
    }

    const declared = getMimeType(headers.get(HttpHeader.ContentType));
    const mimeType = declared || DEFAULT_CONTENT_TYPE;

    // Only set when nothing else set one, so an existing one does not get replaced.
    if (declared === '') {
      headers.set(HttpHeader.ContentType, mimeType);
    }

    const codec = findCodecForMime(userCodecs, mimeType);

    if (!codec) {
      throw new AduceError(
        `No codec could be found to encode mime type "${mimeType}". Add one to the \`codecs\` option, or change \`consumes\`.`,
        { kind: AduceErrorKind.Http },
      );
    }

    return await serializeWith(codec, body, { headers });
  } catch (cause) {
    throw toAduceError(cause, AduceErrorKind.Plugin, 'Failed to encode the request body.');
  }
};

const resolveResponseCodec = (
  response: Response,
  codecs: readonly AnyCodec[],
  produces: readonly string[],
  passthrough: boolean,
): { codec: AnyCodec | undefined; mimeType: string } => {
  if (passthrough) {
    return { codec: passthroughCodec, mimeType: '' };
  }

  const mimeType = getMimeType(response.headers.get(HttpHeader.ContentType));

  // If the response contains a mime type that the caller never said was accepted, then
  // it gets ignored, even there is a codec supplied in `codecs` that could handle it.
  if (!produces.includes(mimeType)) {
    return { codec: undefined, mimeType };
  }

  return { codec: findCodecForMime(codecs, mimeType), mimeType };
};

/**
 * Forward through an abort error so that it's clear it's an abort.
 */
const kindOfDecodeFailure = (cause: unknown): AduceErrorKinds =>
  isAbortError(cause) ? AduceErrorKind.Aborted : AduceErrorKind.Plugin;

export const decodeResponseBody = async (
  response: Response,
  request: RequestContext,
  codecs: readonly AnyCodec[],
  produces: readonly string[],
  passthrough: boolean,
): Promise<unknown> => {
  try {
    const { codec, mimeType } = resolveResponseCodec(response, codecs, produces, passthrough);

    if (!codec) {
      throw new AduceError(
        `No codec could be found to decode mime type "${mimeType}". Add it to \`produces\` and supply a codec for it.`,
        { kind: AduceErrorKind.Http },
      );
    }

    return await codec.deserialize(response);
  } catch (cause) {
    throw toAduceError(cause, kindOfDecodeFailure(cause), 'Failed to decode the response body.', {
      request,
      response,
    });
  }
};

/**
 * An error response is separate from the success path, where a response content type must be
 * in `produces`, and instead it pulls from any installed codec to try and decode the error.
 *
 * This is because the `Accept` header is generally ignored for errors, and being able to
 * read what the error is that the server returned is more useful that being strict about
 * the mime types. Further validation via schemas can be used to restrict the shape if
 * necessary.
 */
export const decodeErrorResponseBody = async (
  response: Response,
  request: RequestContext,
  codecs: readonly AnyCodec[],
): Promise<unknown> => {
  const mimeType = getMimeType(response.headers.get(HttpHeader.ContentType));
  const codec = findCodecForMime(codecs, mimeType);

  if (!codec) {
    return undefined;
  }

  try {
    return await codec.deserialize(response);
  } catch (cause) {
    throw toAduceError(cause, kindOfDecodeFailure(cause), 'Failed to decode the response body.', {
      request,
      response,
    });
  }
};
