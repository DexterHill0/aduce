import { AduceError, AduceErrorKind, definePlugin, type FetchPlugin } from '@aduce/aduce';

/**
 * How much of a call a deadline applies to.
 */
export const TimeoutCover = {
  /**
   * Time-to-first-byte. The timeout is cancelled once the body is returned, so
   * body parsing is not included in the timeout.
   */
  ResponseHead: 'response-head',
  /**
   * The timeout persists for the entire call, even after the body was returned.
   * If body parsing takes longer than the timeout, it will be aborted.
   */
  WholeCall: 'whole-call',
} as const;

export type TimeoutCovers = (typeof TimeoutCover)[keyof typeof TimeoutCover];

export type TimeoutOptions = {
  /**
   * How long a call may take before it is aborted.
   */
  readonly milliseconds: number;
  /**
   * See `{@link TimeoutCovers}`. Defaults to `ResponseHead`.
   */
  readonly covers?: TimeoutCovers;
};

const TIMEOUT_MESSAGE = 'The operation was aborted due to timeout';
const TIMEOUT_NAME = 'TimeoutError';

/**
 * Returns `true` if the error is a `TimeoutError` that was thrown from an AbortSignal,
 * or is contained inside an `AduceError`.
 */
export const isTimeoutError = (error: unknown): boolean => {
  if (error instanceof DOMException) {
    return error.name === TIMEOUT_NAME;
  }

  return (
    error instanceof AduceError &&
    error.kind === AduceErrorKind.Aborted &&
    error.cause instanceof DOMException &&
    error.cause.name === TIMEOUT_NAME
  );
};

/**
 * A deadline that can be called off once the response head arrives as `AbortSignal.timeout` cannot be stopped.
 *
 * See: https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static#description
 */
const stoppableTimeout = (milliseconds: number): { signal: AbortSignal; stop: () => void } => {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new DOMException(TIMEOUT_MESSAGE, TIMEOUT_NAME)),
    milliseconds,
  );

  return { signal: controller.signal, stop: () => clearTimeout(timer) };
};

/**
 * A plugin that aborts a call that takes longer than `milliseconds`.
 *
 * By default the timeout will be cancelled once the body has returned, so body parsing does not
 * fall inside the timeout. This can be changed with `{@link TimeoutOptions.covers}`.
 *
 * The plugin will merge its `AbortSignal` with any existing signals on the request already, using
 * `AbortSignal.any`.
 *
 * ```ts
 * const client = createClient({ baseUrl, plugins: [timeout({ milliseconds: 10_000 })] }, routes);
 * ```
 *
 * The timeout belongs to the plugin, so it is _per-client_ rather than per call. For one call that
 * needs its own specific timeout, pass `signal: AbortSignal.timeout(ms)`.
 */
export const timeout = (options: TimeoutOptions): FetchPlugin => {
  const { milliseconds } = options;
  const covers = options.covers ?? TimeoutCover.ResponseHead;

  if (!Number.isFinite(milliseconds) || milliseconds <= 0) {
    throw new RangeError('`milliseconds` must be a positive, finite number.');
  }

  // Locals is a unique empty object for every call. `WeakMap` checks equality by reference,
  // so two different empty objects will not be equal, allowing this to track each call.
  const deadlines = new WeakMap<object, () => void>();

  const stop = (locals: object) => {
    deadlines.get(locals)?.();
    deadlines.delete(locals);
  };

  return definePlugin({
    id: 'aduce:plugin/timeout',
    name: 'Timeout for Aduce',
    description: 'Aborts a call that takes longer than a set deadline.',
    version: '0.1.0',
    hooks: {
      // Runs right before the fetch, so the timeout starts once the body is encoded rather than
      // wasting time on tasks that happen before the fetch.
      onRequest: (context) => {
        if (covers === TimeoutCover.WholeCall) {
          return {
            ...context,
            signal: AbortSignal.any([context.signal, AbortSignal.timeout(milliseconds)]),
          };
        }

        const deadline = stoppableTimeout(milliseconds);

        deadlines.set(context.locals, deadline.stop);

        return { ...context, signal: AbortSignal.any([context.signal, deadline.signal]) };
      },
      // The body has arrived, so the deadline is met (if TimeoutCover.ResponseHead is used).
      onResponse: (context) => {
        stop(context.request.locals);
      },
      onError: (context) => {
        stop(context.request.locals);
      },
    },
  });
};
