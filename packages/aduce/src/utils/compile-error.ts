/**
 * Declared as an `interface`, because that is the only thing preventing it from having an implicit
 * index signature. A `type` literal has one, so a consumer annotating the value with anything
 * indexed, such as `{ [key: string]: unknown }`, accidentally absorbs the error and nothing isreported.
 */
export interface CompileError<T> {
  readonly 'aduce:error': T;
}

export type IsCompileError<T> = [T] extends [CompileError<unknown>] ? true : false;

/**
 * A compile error printed structurally rather than by its alias, such as `RouteResponseIsNotEmpty`,
 * so the message itself reaches the diagnostic. Applied wherever an error reaches a type a consumer
 * meets.
 */
export type ShownError<TError> = TError extends unknown
  ? // Distributive, so the result carries no alias of its own. A non-distributive intersection
    // prints as `ShownError<...>` and hides the message again.
    //
    // The map alone produces a type literal, which regains the index signature `CompileError`
    // exists to deny, so the error is intersected back in.
    { readonly [TKey in keyof TError]: TError[TKey] } & CompileError<unknown>
  : never;
