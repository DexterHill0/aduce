declare const ERROR_SYMBOL: unique symbol;

/**
 * The symbol is declared but never defined, which makes the object impossible to construct, so
 * nothing can satisfy one by accident.
 */
export type CompileError<T> = { readonly [ERROR_SYMBOL]: T };

export type IsCompileError<T> = [T] extends [CompileError<unknown>] ? true : false;
