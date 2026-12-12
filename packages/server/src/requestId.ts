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

/**
 * Puts the handled request's `x-request-id` onto each outbound call, so the line a server logs for
 * the request and the lines a client's plugins log for its calls carry one id.
 *
 * A plugin rather than something the client does by itself, so it stays a value the app passes to
 * the clients it wants it on. A module level hook inside `@aduce/aduce` would quietly do nothing
 * wherever two copies of it resolve, the same way two copies break `Brand`.
 *
 * List it before any plugin that logs, as `onRequest` hooks run in order and one reading the headers
 * first sees no id on the line it writes.
 *
 * ```ts
 * createClient({ baseUrl, plugins: [forwardRequestId, fetchLogger] }, routes);
 * ```
 */
export const forwardRequestId = definePlugin({
  id: 'aduce:plugin/server/forward-request-id',
  name: 'Forward request id',
  description: "Copies the handled request's id onto each outbound call.",
  hooks: {
    onRequest: (context) => {
      const requestId = currentRequestId();

      // A call outside a handler has no id to copy, and one that set its own keeps it.
      if (requestId === undefined || context.headers.has(HttpHeader.RequestId)) {
        return;
      }

      const headers = new Headers(context.headers);

      headers.set(HttpHeader.RequestId, requestId);

      return { ...context, headers };
    },
  },
});
