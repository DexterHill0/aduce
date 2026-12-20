import { HttpHeader } from '../http/headers';
import { definePlugin } from './define';

/**
 * Exactly 32 characters, so a byte masked to five bits picks one exactly.
 * Some similar looking characters have been removedl
 */
const ID_ALPHABET = '123456789abcdefghjkmopqrstuvwxyz';

const ID_LENGTH = 6;

/**
 * A short random id for one request, made for readability in a log line rather than uniqueness.
 * Best paired with timestamps in the logs, as a busy service with lots of logs could reasonably
 * expect duplicate log ids.
 *
 * Call it to group work that no request arrived for, such as a script or a startup task, so its
 * lines group the way a handler's do.
 *
 * ```ts
 * await withRequestId(generateRequestId(), () => importEverything());
 * ```
 */
export const generateRequestId = (): string =>
  Array.from(
    globalThis.crypto.getRandomValues(new Uint8Array(ID_LENGTH)),
    // 256 is a multiple of the alphabet's length, so every character is equally likely.
    (byte) => ID_ALPHABET[byte & 31],
  ).join('');

export type CreateRequestIdOptions = {
  /**
   * The name of the header that the request ID is attached to.
   *
   * Defaults to `x-request-id`.
   */
  header?: string;
};

/**
 * Puts an id on each outbound call, on the header specified, which an Aduce server reads and uses
 * in the logger and for further requests. One request id is then able to be traced from the browser
 * all the way to the server, and any outbound calls the server makes to other APIs.
 *
 * This is the browser half of the pair. On the server the id already exists, so a server-side
 * client takes `forwardRequestId` from `@aduce/server` instead, which copies the handled request's
 * id rather than creating one.
 *
 * ```ts
 * createClient({ baseUrl, plugins: [createRequestId()] }, routes);
 * ```
 */
export const createRequestId = ({ header = HttpHeader.RequestId }: CreateRequestIdOptions = {}) =>
  definePlugin({
    id: 'aduce:plugin/create-request-id',
    name: 'Create request id',
    description: 'Puts a fresh id on each outbound call.',
    hooks: {
      onRequest: (context) => {
        // A call that set its own id keeps it, so this composes with any plugin that supplies one.
        if (context.headers.has(header)) {
          return;
        }

        const headers = new Headers(context.headers);

        headers.set(header, generateRequestId());

        return { ...context, headers };
      },
    },
  });
