import type { AduceError } from '@/fetch/errors';
import type { HttpMethods } from '@/fetch/method';
import type { AduceOptions } from '@/fetch/options';
import type { AnyObject, DistributiveOmit } from '@/utils/types';

/**
 * `body` is omitted from the options before intersecting, because by the time a context exists the
 * body has been through a codec: the option holds the caller's value, the context holds the
 * encoded BodyInit. Intersecting the two would make it both at once.
 */
export type RequestContext<TBody = BodyInit | null> = {
  readonly url: URL;
  readonly headers: Headers;
  readonly body: TBody;
  readonly method: HttpMethods;
  readonly signal: AbortSignal;
  readonly locals: AnyObject;
} & DistributiveOmit<AduceOptions, 'body' | 'method'>;

export type ResponseContext = {
  readonly response: Response;
  readonly request: RequestContext;
};

export type SuccessContext<TRes = unknown> = {
  readonly data: TRes;
  readonly response: Response;
  readonly request: RequestContext;
};

export type ErrorContext = {
  readonly response: Response | undefined;
  readonly request: RequestContext;
  readonly error: AduceError;
};
