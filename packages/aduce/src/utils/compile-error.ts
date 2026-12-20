declare const ERROR_SYMBOL: unique symbol;

/**
 * The symbol is declared but never defined, which makes the object impossible to construct, so
 * nothing can satisfy one by accident.
 */
export type CompileError<T> = { readonly [ERROR_SYMBOL]: T };

export type IsCompileError<T> = [T] extends [CompileError<unknown>] ? true : false;

/**
 * A `CompileError` will have an alias, for example `RouteResponseIsNotEmpty`, and TypeScript prefers
 * to print aliases and hide the inner properties. For a compile error, this isn't helpful as you
 * don't see the actual error message.
 *
 * This type wraps compile errors where they're emited and does a map over them. Since a mapped type
 * has no alias, typescript prints the inner fields and therefore you can see the actual message.
 */
export type ShownError<TError> = { readonly [TKey in keyof TError]: TError[TKey] } & {};
