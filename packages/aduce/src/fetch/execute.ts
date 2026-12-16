import type { AnyCodec } from '../codecs/types';
import { DEFAULT_PRODUCES } from '../http/content-type';
import { dropHeaders, HttpHeader, mergeHeaders } from '../http/headers';
import { isBodylessMethod } from '../http/method';
import { isErrorStatus } from '../http/status';
import type { RequestContext } from '../plugins/context';
import { type InitializedHooks, initializePlugins } from '../plugins/registry';
import type { StandardSchemaV1 } from '../standard-schema';
import { AduceError, AduceErrorKind, normalizeError, toNetworkError } from './errors';
import { runErrorHooks, runRequestHooks, runResponseHooks, runSuccessHooks } from './hooks';
import { FORBIDDEN_REQUEST_HEADERS } from './negotiation';
import type { RequestOptions } from './options';
import {
  buildRequestBody,
  decodeErrorResponseBody,
  decodeResponseBody,
  hasResponseBody,
} from './payload';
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
  // `error` is the discriminant here, so `data === null` will not narrow `error`, but
  // `error === null` will narrow `data`.
  { data: TRes; error: null } | { data: null; error: AduceError<TError> };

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

const handleSuccessResponse = async <TRes>(
  response: Response,
  context: RequestContext,
  hooks: InitializedHooks,
  codecs: readonly AnyCodec[],
  produces: readonly string[],
): Promise<RequestEnvelope<TRes>> => {
  const passthrough = context.passthrough === true;
  const decodedBody = hasResponseBody(response, context.method)
    ? await decodeResponseBody(response, context, codecs, produces, passthrough)
    : undefined;

  // `RequestContext` uses `RequestOptions` with the generic defaults, which means the schemas
  // default to `undefined`, so this is widened to the correct type.
  const responseSchema: StandardSchemaV1 | undefined = !passthrough
    ? (context.schemas?.response as StandardSchemaV1 | undefined)
    : undefined;

  if (!responseSchema) {
    await runSuccessHooks(hooks.onSuccess, decodedBody, response, context);

    return { data: decodedBody as TRes, response, request: context };
  }

  const result = await responseSchema['~standard'].validate(decodedBody);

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
  const expectsErrorBody =
    isErrorStatus(response.status) && hasResponseBody(response, context.method);

  const decodedBody = expectsErrorBody
    ? await decodeErrorResponseBody(response, context, codecs)
    : undefined;

  const error = await normalizeError({
    kind: AduceErrorKind.Http,
    request: context,
    response,
    decodedBody,
    errorSchema:
      expectsErrorBody && context.passthrough !== true ? context.schemas?.error : undefined,
  });

  await runErrorHooks(hooks.onError, { response, request: context, error });

  throw error;
};

export const executeRequest = async <TRes = unknown>(
  path: string,
  options: RequestOptions,
): Promise<RequestEnvelope<TRes>> => {
  const initialized = await initializePlugins(options);
  const initializedOptions = initialized.options;

  const fetchImpl = initializedOptions.customFetchImpl ?? globalThis.fetch;
  const controller = new AbortController();
  const signal = initializedOptions.signal ?? controller.signal;
  const method = initializedOptions.method;
  const codecs = initializedOptions.codecs ?? [];
  const passthrough = initializedOptions.passthrough === true;
  const mergedHeaders = mergeHeaders(initializedOptions.headers);
  // A passthrough defines no codecs, so it forwards an incoming request's headers as they are.
  const headers = passthrough
    ? mergedHeaders
    : dropHeaders(mergedHeaders, FORBIDDEN_REQUEST_HEADERS);
  const produces = passthrough ? [] : (initializedOptions.produces ?? DEFAULT_PRODUCES);
  // Unlike produces, no consumes set means no content in the body, so leave it undefined rather than
  // defaulting to `DEFAULT_CONSUMES`.
  const consumes = passthrough ? undefined : initializedOptions.consumes;

  if (!passthrough) {
    headers.set(HttpHeader.Accept, produces.join(', '));
  }

  // The `body` schema is not run here. It describes the shape on the network, which is its input,
  // so the value is sent as-is and only the receiving side validates it. This is the same behaviour
  // for all of the schemas.
  const body = isBodylessMethod(initializedOptions.method)
    ? null
    : await buildRequestBody(initializedOptions.body, headers, codecs, consumes, passthrough);

  let url: URL;

  try {
    url = resolveRequestUrl(urlFor(path, initializedOptions));
  } catch (cause) {
    throw toNetworkError(cause, 'Invalid URL.');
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
 * Every call returns a `{@link RequestEnvelope}`, so the response and the request context are
 * included. A `throw: false` call gets the error in the evelope too, rather than being thrown.
 *
 * Both a one-off `fetch` and a client route call this function.
 */
export const resolveCall = async (path: string, options: RequestOptions): Promise<unknown> => {
  if (options.passthrough !== true && options.throw === false) {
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

  return executeRequest(path, options);
};
