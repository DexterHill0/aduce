import { findCodecForMime, getMimeType } from '@/codecs/match';
import type { AnyCodec, CodecSerializeContext } from '@/codecs/types';
import { BODYLESS_STATUS, DEFAULT_CONTENT_TYPE, HttpHeader } from '@/constants';
import type { ErrorContext, RequestContext } from '@/fetch/context';
import type { AduceOptions, HttpMethods } from '@/fetch/options';
import type { OnErrorHook, OnRequestHook, OnResponseHook, OnSuccessHook } from '@/plugins/types';
import { defaultParamsSerializer } from '@/serializers/params';
import { defaultQuerySerializer } from '@/serializers/query';
import type { StandardSchemaV1 } from '@/standard-schema';

import { AduceError, AduceErrorKind, normalizeError, toAduceError } from './errors';
import { mergeHeaders } from './headers';
import { HttpMethod } from './method';
import { buildURL } from './url';
import { initializePlugins, type InitializedHooks, type MergedHook } from '../plugins/registry';

export type RequestEnvelope<TRes = unknown> = {
  data: TRes;
  response: Response;
  request: RequestContext;
};

export type ThrowFalseResult<TRes, TError = unknown> =
  | { data: TRes; error: null }
  | { data: null; error: AduceError<TError> };

const resolveMethod = (options: AduceOptions): HttpMethods => {
  if (options.method) {
    return options.method;
  }

  return options.body !== undefined && options.body !== null ? HttpMethod.Post : HttpMethod.Get;
};

const isNativeBodyInit = (body: unknown): body is BodyInit =>
  typeof body === 'string' ||
  body instanceof FormData ||
  body instanceof URLSearchParams ||
  body instanceof Blob ||
  body instanceof ArrayBuffer ||
  body instanceof ReadableStream ||
  ArrayBuffer.isView(body);

const serializeWith = async (
  codec: AnyCodec,
  body: unknown,
  context: CodecSerializeContext,
): Promise<BodyInit> => {
  const serialize = codec.serialize as (
    body: unknown,
    context: CodecSerializeContext,
  ) => BodyInit | Promise<BodyInit>;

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
  contentType: string | undefined,
): Promise<BodyInit | null> => {
  if (body === null || body === undefined) {
    return null;
  }

  try {
    // `contentType` is what the body type was inferred from, so it takes precedence over a
    // content-type set by hand in `headers`. Without that the compile-time codec and the runtime
    // codec could differ, which is the whole thing this is meant to rule out.
    if (contentType) {
      headers.set(HttpHeader.ContentType, contentType);
    }

    let mimeType = getMimeType(headers.get(HttpHeader.ContentType));

    if (!mimeType) {
      if (isNativeBodyInit(body)) {
        return body;
      }

      mimeType = DEFAULT_CONTENT_TYPE;
      headers.set(HttpHeader.ContentType, mimeType);
    }

    const codec = findCodecForMime(userCodecs, mimeType);

    if (!codec) {
      throw new AduceError(
        `No codec could be found to encode mime type "${mimeType}". Add one to the \`codecs\` option, or change \`contentType\`.`,
        { kind: AduceErrorKind.Http },
      );
    }

    return await serializeWith(codec, body, { headers });
  } catch (cause) {
    throw toAduceError(cause, AduceErrorKind.Plugin, 'Failed to encode the request body.');
  }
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

const decodeResponseBody = async (
  response: Response,
  request: RequestContext,
  codecs: readonly AnyCodec[],
): Promise<unknown> => {
  try {
    const mimeType = getMimeType(response.headers.get(HttpHeader.ContentType));
    const codec = findCodecForMime(codecs, mimeType);

    if (!codec) {
      throw new AduceError(
        `No codec could be found to decode mime type "${mimeType}". Install a plugin providing a codec for it.`,
        { kind: AduceErrorKind.Http },
      );
    }

    return await codec.deserialize(response, { response, request });
  } catch (cause) {
    throw toAduceError(cause, AduceErrorKind.Plugin, 'Failed to decode the response body.', {
      request,
      response,
    });
  }
};

const decodeErrorResponseBody = async (
  response: Response,
  request: RequestContext,
  codecs: readonly AnyCodec[],
): Promise<unknown> => {
  const mimeType = getMimeType(response.headers.get(HttpHeader.ContentType));

  if (!findCodecForMime(codecs, mimeType)) {
    return undefined;
  }

  return decodeResponseBody(response, request, codecs);
};

const handleSuccessResponse = async <TRes>(
  response: Response,
  context: RequestContext,
  hooks: InitializedHooks,
  codecs: readonly AnyCodec[],
): Promise<RequestEnvelope<TRes>> => {
  const decoded = hasResponseBody(response, context.method)
    ? await decodeResponseBody(response, context, codecs)
    : undefined;

  const result = await context.schema.response['~standard'].validate(decoded);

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
    errorSchema: context.schema.error,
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
  const method = resolveMethod(initializedOptions);
  const headers = new Headers(mergeHeaders(initializedOptions.headers));
  const codecs = initializedOptions.codecs ?? [];

  if (!initializedOptions.schema?.response) {
    throw new AduceError(
      'No response schema was provided. Use `unvalidated<...>()` if you want to opt out of validation.',
      { kind: AduceErrorKind.Validation },
    );
  }

  const validatedBody = await validateRequestBody(
    initializedOptions.body,
    initializedOptions.schema.body,
  );
  const body = await buildRequestBody(
    validatedBody,
    headers,
    codecs,
    initializedOptions.contentType,
  );

  let url: URL;

  try {
    url = buildURL(path, {
      baseURL: initializedOptions?.baseUrl,
      params: initializedOptions?.params,
      query: initializedOptions?.query,
      querySerializer: initializedOptions?.serializers?.query ?? defaultQuerySerializer,
      paramsSerializer: initializedOptions?.serializers?.params ?? defaultParamsSerializer,
    });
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

  if (response.ok) {
    return handleSuccessResponse<TRes>(response, context, initialized.hooks, codecs);
  }

  return handleErrorResponse(response, context, initialized.hooks, codecs);
};
