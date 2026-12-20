import {
  definePlugin,
  type ErrorContext,
  type FetchPlugin,
  HttpHeader,
  type RequestContext,
  type StandardSchemaV1,
  type SuccessContext,
} from '@aduce/aduce';
import type { Logger } from 'pino';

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
   * The request header every line's `requestId` is read from, `x-request-id` by default. A call
   * without the header leaves the field off the line. It should be consistent with whatever
   * `createRequestId` and `forwardRequestId` write, which also default to `x-request-id`.
   */
  readonly requestIdHeader?: string;
  /**
   * Request/response headers and bodies are omitted unless enabled here.
   */
  readonly showHeaders?: RequestResponseToggle;
  readonly showBody?: RequestResponseToggle;
  readonly maxPreviewLength?: number;
  /**
   * Headers listed here will have their values printed as `[redacted]`. Default redacted headers
   * are: `authorization`, `proxy-authorization`, `cookie`, and `set-cookie`.
   */
  readonly redactHeaders?: readonly string[];
};

type RequestLogState = {
  readonly logger: Logger;
  readonly startTime: number;
};

const RUNTIME = typeof window === 'undefined' ? 'server' : 'browser';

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

const REDACTED_HEADERS: readonly string[] = [
  'authorization',
  'proxy-authorization',
  'cookie',
  'set-cookie',
];

const REDACTED = '[redacted]';

const serializeHeaders = (
  headers: Headers,
  redacted: ReadonlySet<string>,
): Record<string, string> =>
  Object.fromEntries(
    [...headers.entries()].map(([name, value]) => [
      name,
      redacted.has(name.toLowerCase()) ? REDACTED : value,
    ]),
  );

const issueLocation = (path: StandardSchemaV1.Issue['path']): string => {
  if (!path || path.length === 0) {
    return '(root)';
  }

  return path
    .map((segment) => (typeof segment === 'object' ? String(segment.key) : String(segment)))
    .join('.');
};

/**
 * One `path: message` string per issue, as a validation failure's own message says only that
 * validation failed. Without these the log line only indicates the call but not the field
 * that failed it.
 */
const serializeIssues = (issues: readonly StandardSchemaV1.Issue[]): string[] =>
  issues.map((issue) => `${issueLocation(issue.path)}: ${issue.message}`);

const getErrorFields = (context: ErrorContext): Record<string, unknown> => ({
  err: {
    type: context.error.name,
    message: context.error.message,
    stack: context.error.stack,
    kind: context.error.kind,
    ...(context.error.status > 0 ? { status: context.error.status } : {}),
    ...(context.error.statusText ? { statusText: context.error.statusText } : {}),
    ...(context.error.issues ? { issues: serializeIssues(context.error.issues) } : {}),
  },
});

const getRequestFields = (
  context: RequestContext,
  showHeaders: boolean,
  showBody: boolean,
  maxPreviewLength: number,
  redacted: ReadonlySet<string>,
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
  ...(showHeaders ? { headers: serializeHeaders(context.headers, redacted) } : {}),
  ...(showBody ? { body: previewBody(context.body, maxPreviewLength) } : {}),
});

// Prints time only to two decimal places, as `performance.now()` is microsecond precision.
const elapsedMs = (startTime: number): number =>
  Math.round((globalThis.performance.now() - startTime) * 100) / 100;

const getResponseFields = (
  context: SuccessContext,
  durationMs: number,
  showHeaders: boolean,
  showBody: boolean,
  maxPreviewLength: number,
  redacted: ReadonlySet<string>,
): Record<string, unknown> => ({
  event: 'aduce.response',
  method: context.request.method,
  url: context.request.url.href,
  status: context.response.status,
  ...(context.response.statusText ? { statusText: context.response.statusText } : {}),
  durationMs,
  ...(showHeaders ? { headers: serializeHeaders(context.response.headers, redacted) } : {}),
  ...(showBody ? { body: previewBody(context.data, maxPreviewLength) } : {}),
});

const getErrorLogFields = (
  context: ErrorContext,
  durationMs: number,
  showHeaders: RequestResponseToggle | undefined,
  showBody: RequestResponseToggle | undefined,
  maxPreviewLength: number,
  redacted: ReadonlySet<string>,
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
  ...(showHeaders?.request
    ? { requestHeaders: serializeHeaders(context.request.headers, redacted) }
    : {}),
  ...(showHeaders?.response && context.response
    ? { responseHeaders: serializeHeaders(context.response.headers, redacted) }
    : {}),
  ...(showBody?.response ? { body: previewBody(context.error.details, maxPreviewLength) } : {}),
  ...getErrorFields(context),
});

/**
 * Logs structured request lifecycle events through a Pino logger.
 *
 * It can run in both environments (browser and node), as it only reads the call and writes through
 * the logger it is given. The logger itself controls which side is allowed. For example, installing
 * a transport into the logger means it can only run on node, or using the `browser` options means
 * it only runs in the context of a browser.
 */
export const pinoLogger = (options: PinoLoggerOptions): FetchPlugin => {
  const timings = new WeakMap<object, RequestLogState>();
  const maxPreviewLength = options.maxPreviewLength ?? 150;
  const requestIdHeader = options.requestIdHeader ?? HttpHeader.RequestId;
  const redacted = new Set(
    [...REDACTED_HEADERS, ...(options.redactHeaders ?? [])].map((name) => name.toLowerCase()),
  );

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

        const requestId = context.headers.get(requestIdHeader);
        // Bound to a child rather than written per line, so the response and error lines carry them
        // without each field builder having to repeat them.
        const logger = options.logger.child({
          runtime: RUNTIME,
          ...(requestId === null ? {} : { requestId }),
          ...(context.routeName === undefined ? {} : { route: context.routeName }),
          ...(context.label === undefined ? {} : { label: context.label }),
        });

        timings.set(context.locals, { logger, startTime: globalThis.performance.now() });
        logger.info(
          getRequestFields(
            context,
            options.showHeaders?.request ?? false,
            options.showBody?.request ?? false,
            maxPreviewLength,
            redacted,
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
          elapsedMs(state.startTime),
          options.showHeaders?.response ?? false,
          options.showBody?.response ?? false,
          maxPreviewLength,
          redacted,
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
            elapsedMs(state.startTime),
            options.showHeaders,
            options.showBody,
            maxPreviewLength,
            redacted,
          ),
          'Fetch request failed',
        );

        timings.delete(context.request.locals);
      },
    },
  });
};
