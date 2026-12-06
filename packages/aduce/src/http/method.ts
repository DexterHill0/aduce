export const HttpMethod = {
  Get: 'GET',
  Post: 'POST',
  Put: 'PUT',
  Patch: 'PATCH',
  Delete: 'DELETE',
  Head: 'HEAD',
  Options: 'OPTIONS',
} as const;

export type HttpMethods = (typeof HttpMethod)[keyof typeof HttpMethod];

/**
 * Methods where a request body carries no meaning.
 */
export const BODYLESS_METHOD = {
  Get: HttpMethod.Get,
  Head: HttpMethod.Head,
  Options: HttpMethod.Options,
} as const;

export type BodylessMethods = (typeof BODYLESS_METHOD)[keyof typeof BODYLESS_METHOD];

export type IsBodylessMethod<TMethod extends HttpMethods> = TMethod extends BodylessMethods
  ? true
  : false;

const BODYLESS_METHOD_VALUES: readonly string[] = Object.values(BODYLESS_METHOD);

export const isBodylessMethod = (method: string): method is BodylessMethods =>
  BODYLESS_METHOD_VALUES.includes(method);
