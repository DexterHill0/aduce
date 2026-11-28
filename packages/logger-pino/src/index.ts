import type { Logger } from 'pino';

import {
  definePlugin,
  HttpHeader,
  type AducePlugin,
  type ErrorContext,
  type RequestContext,
  type SuccessContext,
} from '@aduce/aduce';

type RequestResponseToggle = {
  readonly request?: boolean;
  readonly response?: boolean;
};

export type PinoLoggerOptions = {
  readonly logger: Logger;
  /**
   * Enables/disables logging. A function is evaluated once per request.
   */
  readonly enabled?: boolean | (() => boolean | Promise<boolean>);
  /**
   * Optionally set a request ID header. Disabled by default to avoid changing request behavior.
   */
  readonly requestIdHeader?: string | false;
  /**
   * Request/response headers and bodies are omitted unless enabled here.
   */
  readonly showHeaders?: RequestResponseToggle;
  readonly showBody?: RequestResponseToggle;
  readonly maxPreviewLength?: number;
};

type RequestLogState = {
  readonly logger: Logger;
  readonly startTime: number;
};

const stringifyBody = (body: unknown): string | undefined => {
  if (body === undefined || body === null) {
    return undefined;
  }

  if (typeof body === 'string') {
    return body;
  }

  if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) {
    return body.toString();
  }

  if (typeof Blob !== 'undefined' && body instanceof Blob) {
    return `[Blob ${body.type || 'application/octet-stream'}, ${body.size} bytes]`;
  }

  if (typeof FormData !== 'undefined' && body instanceof FormData) {
    return '[FormData]';
  }

  if (body instanceof ArrayBuffer) {
    return `[ArrayBuffer ${body.byteLength} bytes]`;
  }

  if (ArrayBuffer.isView(body)) {
    return `[${body.constructor.name} ${body.byteLength} bytes]`;
  }

  if (typeof body === 'object' && 'getReader' in body) {
    return '[ReadableStream]';
  }

  try {
    return JSON.stringify(body) ?? String(body);
  } catch {
    return '[unserializable body]';
  }
};

const previewBody = (body: unknown, maxLength: number): string | undefined => {
  const serialized = stringifyBody(body);

  if (serialized === undefined || serialized.length <= maxLength) {
    return serialized;
  }

  return `${serialized.slice(0, maxLength)}...`;
};

const serializeHeaders = (headers: Headers): Record<string, string> =>
  Object.fromEntries(headers.entries());

const getErrorFields = (context: ErrorContext): Record<string, unknown> => ({
  err: {
    type: context.error.name,
    message: context.error.message,
    stack: context.error.stack,
    kind: context.error.kind,
    ...(context.error.status > 0 ? { status: context.error.status } : {}),
    ...(context.error.statusText ? { statusText: context.error.statusText } : {}),
  },
});

const requestIdFor = (context: RequestContext, headerName: string | false): string => {
  if (headerName) {
    const existingId = context.headers.get(headerName);

    if (existingId) {
      return existingId;
    }

    const requestId = globalThis.crypto.randomUUID();

    context.headers.set(headerName, requestId);

    return requestId;
  }

  return globalThis.crypto.randomUUID();
};

const getRequestFields = (
  context: RequestContext,
  showHeaders: boolean,
  showBody: boolean,
  maxPreviewLength: number,
): Record<string, unknown> => ({
  event: 'aduce.request',
  method: context.method,
  url: context.url.href,
  ...(context.headers.get(HttpHeader.Accept)
    ? { accept: context.headers.get(HttpHeader.Accept) }
    : {}),
  ...(context.headers.get(HttpHeader.ContentType)
    ? { contentType: context.headers.get(HttpHeader.ContentType) }
    : {}),
  ...(showHeaders ? { headers: serializeHeaders(context.headers) } : {}),
  ...(showBody ? { body: previewBody(context.body, maxPreviewLength) } : {}),
});

const getResponseFields = (
  context: SuccessContext,
  durationMs: number,
  showHeaders: boolean,
  showBody: boolean,
  maxPreviewLength: number,
): Record<string, unknown> => ({
  event: 'aduce.response',
  method: context.request.method,
  url: context.request.url.href,
  status: context.response.status,
  ...(context.response.statusText ? { statusText: context.response.statusText } : {}),
  durationMs,
  ...(showHeaders ? { headers: serializeHeaders(context.response.headers) } : {}),
  ...(showBody ? { body: previewBody(context.data, maxPreviewLength) } : {}),
});

const getErrorLogFields = (
  context: ErrorContext,
  durationMs: number,
  showHeaders: RequestResponseToggle | undefined,
  showBody: RequestResponseToggle | undefined,
  maxPreviewLength: number,
): Record<string, unknown> => ({
  event: 'aduce.error',
  method: context.request.method,
  url: context.request.url.href,
  ...(context.response
    ? {
        status: context.response.status,
        ...(context.response.statusText ? { statusText: context.response.statusText } : {}),
      }
    : {}),
  durationMs,
  ...(showHeaders?.request ? { requestHeaders: serializeHeaders(context.request.headers) } : {}),
  ...(showHeaders?.response && context.response
    ? { responseHeaders: serializeHeaders(context.response.headers) }
    : {}),
  ...(showBody?.response ? { body: previewBody(context.error.details, maxPreviewLength) } : {}),
  ...getErrorFields(context),
});

/**
 * Logs structured request lifecycle events through a Pino logger.
 */
export const pinoLogger = (options: PinoLoggerOptions): AducePlugin => {
  const timings = new WeakMap<object, RequestLogState>();
  const maxPreviewLength = options.maxPreviewLength ?? 150;
  const requestIdHeader = options.requestIdHeader ?? false;

  if (!Number.isInteger(maxPreviewLength) || maxPreviewLength < 0) {
    throw new RangeError('`maxPreviewLength` must be a positive integer.');
  }

  return definePlugin({
    id: 'aduce:pino-logger',
    name: 'Pino Logger for Aduce',
    version: '0.1.0',
    hooks: {
      onRequest: async (context) => {
        const enabled =
          typeof options.enabled === 'function'
            ? await options.enabled()
            : (options.enabled ?? true);

        if (!enabled) {
          return;
        }

        const requestId = requestIdFor(context, requestIdHeader);
        const logger = options.logger.child({ requestId });

        timings.set(context.locals, { logger, startTime: globalThis.performance.now() });
        logger.info(
          getRequestFields(
            context,
            options.showHeaders?.request ?? false,
            options.showBody?.request ?? false,
            maxPreviewLength,
          ),
          'Fetch request started',
        );
      },
      onSuccess: (context) => {
        const state = timings.get(context.request.locals);

        if (!state) {
          return;
        }

        const fields = getResponseFields(
          context,
          globalThis.performance.now() - state.startTime,
          options.showHeaders?.response ?? false,
          options.showBody?.response ?? false,
          maxPreviewLength,
        );

        if (context.response.ok) {
          state.logger.info(fields, 'Fetch request completed');
        } else {
          state.logger.warn(fields, 'Fetch request returned a non-success status');
        }

        timings.delete(context.request.locals);
      },
      onError: (context) => {
        const state = timings.get(context.request.locals);

        if (!state) {
          return;
        }

        state.logger.error(
          getErrorLogFields(
            context,
            globalThis.performance.now() - state.startTime,
            options.showHeaders,
            options.showBody,
            maxPreviewLength,
          ),
          'Fetch request failed',
        );

        timings.delete(context.request.locals);
      },
    },
  });
};
