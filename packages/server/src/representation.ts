const REPRESENTATION = 'representation';

/**
 * One of a route's `produces` paired with the body encoded as it, created by `response.as`. The
 * mime travels with the body, so a handler cannot name one representation and return another.
 */
export type Representation<
  TMimeType extends string | undefined = string | undefined,
  TBody = unknown,
> = {
  /** Marks a representation, so a body with its own `mimeType` is not taken for one. */
  readonly aduce: typeof REPRESENTATION;
  readonly mimeType: TMimeType;
  readonly body: TBody;
};

/**
 * An answer with no body, created by `response.empty`.
 */
export type EmptyResponse = Representation<undefined, undefined>;

export const representationOf = <const TMimeType extends string | undefined, TBody>(
  mimeType: TMimeType,
  body: TBody,
): Representation<TMimeType, TBody> => ({ aduce: REPRESENTATION, mimeType, body });

export const emptyResponse = (): EmptyResponse => representationOf(undefined, undefined);

const isRepresentation = (value: unknown): value is Representation =>
  typeof value === 'object' && value !== null && 'aduce' in value && value.aduce === REPRESENTATION;

/**
 * Splits a handler's answer into the mime it named and the body to encode. A value that is not a
 * `Representation` only arrives once the types are erased, and is a body naming no mime.
 */
export const toRepresentation = (
  value: unknown,
): { readonly mimeType: string | undefined; readonly body: unknown } =>
  isRepresentation(value)
    ? { mimeType: value.mimeType, body: value.body }
    : { mimeType: undefined, body: value };
