import type { CompileError, GuardedHeaders } from '@aduce/aduce';

type UseResponseAsOption =
  CompileError<'Setting the `Content-Type` header is forbidden. Return `response.as(mimeType, body)` instead, as the mime is what selects the codec that encodes the body.'>;

/**
 * The response headers a handler may not set. `Accept` describes a request, so it is not guarded.
 */
type ResponseHeaderGuards = {
  // `response.as` names the mime, and that mime's codec writes the header.
  readonly 'content-type': UseResponseAsOption;
};

/**
 * The headers a handler writes the response through. See `{@link GuardedHeaders}`.
 */
export type ResponseHeaders = GuardedHeaders<ResponseHeaderGuards>;
