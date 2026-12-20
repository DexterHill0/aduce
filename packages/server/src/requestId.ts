import { AsyncLocalStorage } from 'node:async_hooks';

import { definePlugin, HttpHeader } from '@aduce/aduce';

type RequestScope = { readonly requestId: string };

/**
 * Async local storage rather than an argument, because the route clients a handler calls are created
 * once, usually globally, and therefore never see the request.
 */
const storage = new AsyncLocalStorage<RequestScope>();

/**
 * Runs a handler with the id that `currentRequestId` and `forwardRequestId` read.
 */
export const withRequestId = <T>(requestId: string, run: () => Promise<T>): Promise<T> =>
  storage.run({ requestId }, run);

/**
 * The id of the request being handled, or `undefined` outside a handler.
 */
export const currentRequestId = (): string | undefined => storage.getStore()?.requestId;

export type ForwardRequestIdOptions = {
  /**
   * The name of the header that the request ID is attached to.
   *
   * Defaults to `x-request-id`.
   */
  header?: string;
};

/**
 * Puts the handled request's `x-request-id` onto each outbound call, so the line a server logs for
 * the request and the lines a client's plugins log for its calls carry one id.
 *
 * This is the server half of the pair. A browser has no handled request to copy from, so a
 * browser-side client takes `createRequestId` from `@aduce/aduce`, which creates one instead.
 *
 * List it before any plugin that logs, as `onRequest` hooks run in order and one reading the headers
 * first sees no id on the line it writes.
 *
 * It only fires inside a `routeHandler`, which is what enters the scope the id lives in. A client
 * reached from a plain Next handler has no scope to read, so that handler copies the header itself.
 *
 * ```ts
 * createClient({ baseUrl, plugins: [forwardRequestId(), fetchLogger] }, routes);
 * ```
 */
export const forwardRequestId = ({ header = HttpHeader.RequestId }: ForwardRequestIdOptions = {}) =>
  definePlugin({
    id: 'aduce:plugin/server/forward-request-id',
    name: 'Forward request id',
    description: "Copies the handled request's id onto each outbound call.",
    hooks: {
      onRequest: (context) => {
        const requestId = currentRequestId();

        // A call outside a handler has no id to copy, and one that set its own keeps it.
        if (requestId === undefined || context.headers.has(header)) {
          return;
        }

        const headers = new Headers(context.headers);

        headers.set(header, requestId);

        return { ...context, headers };
      },
    },
  });
