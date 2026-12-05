import { passthroughCodec } from '../codecs/builtin/passthrough';
import { findCodecForMime, getMimeType } from '../codecs/match';
import type { AnyCodec, Codec, CodecSerializeContext } from '../codecs/types';
import { BODYLESS_STATUS, DEFAULT_CONTENT_TYPE, DEFAULT_PRODUCES, HttpHeader } from '../constants';
import { type InitializedHooks, initializePlugins, type MergedHook } from '../plugins/registry';
import type { OnErrorHook, OnRequestHook, OnResponseHook, OnSuccessHook } from '../plugins/types';
import type { StandardSchemaV1 } from '../standard-schema';
import type { ErrorContext, RequestContext } from './context';

import { AduceError, AduceErrorKind, normalizeError, toAduceError } from './errors';
import { mergeHeaders } from './headers';
import { HttpMethod, type HttpMethods, isBodylessMethod } from './method';
import type { AduceOptions } from './options';
import { RELATIVE_ORIGIN, toRequestTarget, urlFor } from './url';

export type RequestEnvelope<TRes = unknown> = {
  data: TRes;
  response: Response;
  request: RequestContext;
};

/**
 * What a call resolves to when `throw` is false.
 */
export type ThrowFalseResult<TRes, TError = unknown> =
  | { data: TRes; error: null }
  | { data: null; error: AduceError<TError> };

const serializeWith = async (
  codec: AnyCodec,
  body: unknown,
  context: CodecSerializeContext,
): Promise<BodyInit> => {
  const serialize = (codec as Codec<unknown>).serialize;

  return serialize(body, context);
};

const hasResponseBody = (response: Response, method: HttpMethods): boolean =>
  method !== HttpMethod.Head &&
  !Object.values(BODYLESS_STATUS).some((status) => status === response.status);

const validateRequestBody = async (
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

const buildRequestBody = async (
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

/**
 * Adds the current pages origin to a relative URL that has the placeholder absolute origin.
 *
 * Outside a browser there is no page to resolve against, but a relative URL cannot be requested
 * anyway so that is an error.
 */
const resolveRequestUrl = (url: URL): URL => {
  if (url.origin !== RELATIVE_ORIGIN) {
    return url;
  }

  const origin = globalThis.location?.origin;

  if (!origin) {
    throw new AduceError(
      `Cannot request "${toRequestTarget(url)}", as it has no origin. Give \`baseUrl\` an absolute URL, which is always required outside a browser.`,
      { kind: AduceErrorKind.Http },
    );
  }

  return new URL(`${url.pathname}${url.search}`, origin);
};

const buildRequestInit = (context: RequestContext): RequestInit => ({
  ...context,
  method: context.method as string,
  body: context.body as BodyInit | null,
});

const runRequestHooks = async (
  hooks: MergedHook<OnRequestHook>,
  context: RequestContext,
): Promise<RequestContext> => {
  let nextContext = context;

  for (const onRequest of hooks) {
    if (onRequest) {
      try {
        const result = await onRequest(nextContext);

        if (result) {
          nextContext = result;
        }
      } catch (cause) {
        throw toAduceError(cause, AduceErrorKind.Plugin, 'An onRequest hook threw an error.', {
          request: nextContext,
        });
      }
    }
  }

  return nextContext;
};

const runResponseHooks = async (
  hooks: MergedHook<OnResponseHook>,
  response: Response,
  request: RequestContext,
): Promise<Response> => {
  let nextResponse = response;

  for (const onResponse of hooks) {
    if (onResponse) {
      try {
        const result = await onResponse({ response: nextResponse, request });

        if (result instanceof Response) {
          nextResponse = result;
        } else if (result) {
          nextResponse = result.response;
        }
      } catch (cause) {
        throw toAduceError(cause, AduceErrorKind.Plugin, 'An onResponse hook threw an error.', {
          request,
          response: nextResponse,
        });
      }
    }
  }

  return nextResponse;
};

const runSuccessHooks = async (
  hooks: MergedHook<OnSuccessHook>,
  data: unknown,
  response: Response,
  request: RequestContext,
): Promise<void> => {
  for (const onSuccess of hooks) {
    if (onSuccess) {
      try {
        await onSuccess({ data, response, request });
      } catch (cause) {
        throw toAduceError(cause, AduceErrorKind.Plugin, 'An onSuccess hook threw an error.', {
          request,
          response,
        });
      }
    }
  }
};

const runErrorHooks = async (
  hooks: MergedHook<OnErrorHook>,
  context: ErrorContext,
): Promise<void> => {
  for (const onError of hooks) {
    if (onError) {
      try {
        await onError(context);
      } catch (cause) {
        throw toAduceError(cause, AduceErrorKind.Plugin, 'An onError hook threw an error.', {
          request: context.request,
          ...(context.response ? { response: context.response } : {}),
        });
      }
    }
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

const decodeResponseBody = async (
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
    throw toAduceError(cause, AduceErrorKind.Plugin, 'Failed to decode the response body.', {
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
const decodeErrorResponseBody = async (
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
    throw toAduceError(cause, AduceErrorKind.Plugin, 'Failed to decode the response body.', {
      request,
      response,
    });
  }
};

const handleSuccessResponse = async <TRes>(
  response: Response,
  context: RequestContext,
  hooks: InitializedHooks,
  codecs: readonly AnyCodec[],
  produces: readonly string[],
): Promise<RequestEnvelope<TRes>> => {
  const passthrough = context.passthrough === true;
  const decoded = hasResponseBody(response, context.method)
    ? await decodeResponseBody(response, context, codecs, produces, passthrough)
    : undefined;

  // `RequestContext` uses `AduceOptions` with the generic defaults, which means the schemas
  // default to `undefined`, so this is widened to the correct type.
  const responseSchema: StandardSchemaV1 | undefined = !passthrough
    ? (context.schemas?.response as StandardSchemaV1 | undefined)
    : undefined;

  if (!responseSchema) {
    await runSuccessHooks(hooks.onSuccess, decoded, response, context);

    return { data: decoded as TRes, response, request: context };
  }

  const result = await responseSchema['~standard'].validate(decoded);

  if (result.issues) {
    const error = await normalizeError({
      kind: AduceErrorKind.Validation,
      request: context,
      response,
      issues: result.issues,
    });

    await runErrorHooks(hooks.onError, { response, request: context, error });

    throw error;
  }

  await runSuccessHooks(hooks.onSuccess, result.value, response, context);

  return { data: result.value as TRes, response, request: context };
};

const handleErrorResponse = async (
  response: Response,
  context: RequestContext,
  hooks: InitializedHooks,
  codecs: readonly AnyCodec[],
): Promise<never> => {
  const decodedBody = await decodeErrorResponseBody(response, context, codecs);
  const error = await normalizeError({
    kind: AduceErrorKind.Http,
    request: context,
    response,
    decodedBody,
    errorSchema: context.passthrough !== true ? context.schemas?.error : undefined,
  });

  await runErrorHooks(hooks.onError, { response, request: context, error });

  throw error;
};

export const executeRequest = async <TRes = unknown>(
  path: string,
  options: AduceOptions,
): Promise<RequestEnvelope<TRes>> => {
  const initialized = await initializePlugins(options);
  const initializedOptions = initialized.options;

  const fetchImpl = initializedOptions.customFetchImpl ?? globalThis.fetch;
  const controller = new AbortController();
  const signal = initializedOptions.signal ?? controller.signal;
  const method = initializedOptions.method;
  const headers = mergeHeaders(initializedOptions.headers);
  const codecs = initializedOptions.codecs ?? [];
  const passthrough = initializedOptions.passthrough === true;
  const produces = passthrough ? [] : (initializedOptions.produces ?? DEFAULT_PRODUCES);
  // Unlike produces, no consumes set means no content in the body, so leave it undefined rather than
  // defaulting to `DEFAULT_CONSUMES`.
  const consumes = passthrough ? undefined : initializedOptions.consumes;

  if (!passthrough) {
    headers.set(HttpHeader.Accept, produces.join(', '));
  }

  let body: BodyInit | null;

  if (isBodylessMethod(initializedOptions.method)) {
    body = null;
  } else {
    const validatedBody = passthrough
      ? initializedOptions.body
      : await validateRequestBody(initializedOptions.body, initializedOptions.schemas?.body);

    body = await buildRequestBody(validatedBody, headers, codecs, consumes, passthrough);
  }

  let url: URL;

  try {
    url = resolveRequestUrl(urlFor(path, initializedOptions));
  } catch (cause) {
    throw toAduceError(cause, AduceErrorKind.Network, 'Invalid URL.');
  }

  const initialContext: RequestContext = {
    ...initializedOptions,
    url,
    headers,
    body,
    method,
    signal,
    locals: {},
  };

  const context = await runRequestHooks(initialized.hooks.onRequest, initialContext);

  let response: Response;

  try {
    response = await fetchImpl(context.url, buildRequestInit(context));
  } catch (cause) {
    const error = await normalizeError({ kind: AduceErrorKind.Network, request: context, cause });

    await runErrorHooks(initialized.hooks.onError, {
      response: undefined,
      request: context,
      error,
    });

    throw error;
  }

  response = await runResponseHooks(initialized.hooks.onResponse, response, context);

  // A passthrough is transparent to the response status. It assumes all responses were
  // successful, as it the downstream code's job to check the status.
  if (response.ok || passthrough) {
    return handleSuccessResponse<TRes>(response, context, initialized.hooks, codecs, produces);
  }

  return handleErrorResponse(response, context, initialized.hooks, codecs);
};

/**
 * Runs a request end-to-end.
 *
 * A passthrough call gets a plain the `Response`, a `throw: false` call gets the error in hand
 * rather than thrown, and anything else gets the codec-decoded data.
 *
 * Both a one-off `fetch` and a client route call this function.
 */
export const resolveCall = async (path: string, options: AduceOptions): Promise<unknown> => {
  if (options.passthrough === true) {
    const envelope = await executeRequest(path, options);

    return envelope.response;
  }

  if (options.throw === false) {
    try {
      const envelope = await executeRequest(path, options);

      return { data: envelope.data, error: null };
    } catch (error) {
      if (error instanceof AduceError) {
        return { data: null, error };
      }

      throw error;
    }
  }

  const envelope = await executeRequest(path, options);

  return envelope.data;
};
