import type { StandardSchemaV1 } from '@standard-schema/spec';

export type { StandardSchemaV1 };

/**
 * Return the input or output of a schema, with an optional fallback.
 */
export type InferSchema<
  TSchema,
  TDirection extends 'input' | 'output',
  TFallback = undefined,
> = TSchema extends StandardSchemaV1
  ? TDirection extends 'input'
    ? StandardSchemaV1.InferInput<TSchema>
    : StandardSchemaV1.InferOutput<TSchema>
  : TFallback;

/**
 * Declares a shape without validating it, for a type a schema cannot describe.
 *
 * A route needing no shape at all can leave the schema out entirely, and take the type its
 * codec decodes to.
 */
export const shape = <T = unknown>(): StandardSchemaV1<T, T> => ({
  '~standard': { version: 1, vendor: 'aduce', validate: (value) => ({ value: value as T }) },
});

export const voidSchema = (): StandardSchemaV1<undefined, undefined> => ({
  '~standard': {
    version: 1,
    vendor: 'aduce',
    validate: (value) =>
      value === undefined || value === null
        ? { value: undefined }
        : { issues: [{ message: 'Expected an empty response body.' }] },
  },
});

/**
 * The shape of error a route may return if it didn't handler didn't return an error of its own.
 * For example, this shape will be returned if route rejects a request because it can't handle
 * a certain Content-Type, as the error occurred before execution ever entered the user's handler.
 *
 * If specifying an error schema in `{@link SchemaFields.error}`, make the validation a union
 * of this error shape and your own error shape, otherwise validation will reject this shape of
 * error if it's returned.
 *
 * @example
 * const AduceError = z.object({
 *   message: z.string(),
 *   details: z.unknown(),
 * });
 *
 * schemas: { error: z.union([AduceError, MyErrorSchema]) }
 */
export type AduceErrorBody = {
  readonly message: string;
  readonly details: unknown;
};
