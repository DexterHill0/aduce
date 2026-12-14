import type { Brand } from '@aduce/aduce';
import { HttpStatus } from '@aduce/aduce';

import { RouteError } from './errors';

type RepresentationBrand = 'aduce:representation/brand';

type Branded<TMimeType extends string | undefined, TBody> = Brand<
  RepresentationBrand,
  {
    readonly mimeType: TMimeType;
    readonly body: TBody;
  }
>;

/**
 * The representation of the body returned by a route handler, created by `response.as`.
 *
 * Branded, to prevent collisions with a user's payload that may contain the same fields.
 */
export type Representation<TMimeType extends string = string, TBody = unknown> = Branded<
  TMimeType,
  TBody
>;

/**
 * A response with no body, created by `response.empty`.
 */
export type EmptyResponse = Branded<undefined, undefined>;

/**
 * Either answer a handler can give.
 *
 * The two fields are always both set or both absent, never a combination.
 */
export type AnyRepresentation = Representation | EmptyResponse;

const brandedOf = <TMimeType extends string | undefined, TBody>(
  mimeType: TMimeType,
  body: TBody,
): Branded<TMimeType, TBody> => ({ mimeType, body }) as Branded<TMimeType, TBody>;

export const representationOf = <const TMimeType extends string, TBody>(
  mimeType: TMimeType,
  body: TBody,
): Representation<TMimeType, TBody> => brandedOf(mimeType, body);

export const emptyResponse = (): EmptyResponse => brandedOf(undefined, undefined);

const hasRepresentationFields = (
  value: unknown,
): value is { readonly mimeType: unknown; readonly body: unknown } =>
  typeof value === 'object' && value !== null && 'mimeType' in value && 'body' in value;

const isRepresentation = (value: unknown): value is AnyRepresentation =>
  hasRepresentationFields(value) &&
  // If the mime is undefined.
  (value.mimeType === undefined
    ? // And the body is absent, that means it came from `response.empty`.
      value.body === undefined
    : // Otherwise, the body must be specified. That means both have values, which came from
      // `response.as`.
      value.body !== undefined);

/**
 * A handler's function is typed with `ErasedHandler`, which makes the return type be `unknown`. The brand
 * should prevent the wrong thing from being returned, so a cast would be suitable, but this is
 * just an extra safeguard.
 */
export const toRepresentation = (value: unknown): AnyRepresentation => {
  if (!isRepresentation(value)) {
    throw new RouteError(
      'A handler must answer with `response.as(mimeType, body)`, or `response.empty()` for no body.',
      HttpStatus.InternalServerError,
    );
  }

  return value;
};
