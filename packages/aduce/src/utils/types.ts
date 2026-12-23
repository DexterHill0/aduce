import type { ShownError } from './compile-error';

/**
 * The intersection of a union's members, by putting each in a parameter position and inferring them
 * back out, as a parameter is contravariant.
 *
 * A union is flat, so no member of one is itself a union. `JsonValue | Blob` is not two members, it
 * is every member of `JsonValue` plus `Blob`, and all of them get intersected, so the result is
 * `never` rather than `JsonValue & Blob`. Where the parts have to stay apart, box each in a tuple or
 * a function first, as `CodecBodiesFor` does.
 */
export type UnionToIntersection<TUnion> =
  // Distributes, so each member becomes its own single parameter function.
  (TUnion extends unknown ? (value: TUnion) => void : never) extends (
    value: infer TIntersection,
  ) => void
    ? TIntersection
    : never;

export type ElementType<TArray> = TArray extends readonly (infer TElement)[] ? TElement : never;

export type Prettify<T> = { [K in keyof T]: T[K] } & {};

/**
 * `TOk` when nothing went wrong, otherwise the compile error (`TError`).
 */
export type OrError<TError, TOk> =
  // Boxed, so a union of errors is tested as one. Distributing would return `TOk` for a `never`
  // member of a union that also has an error.
  [TError] extends [never] ? TOk : ShownError<TError>;

declare const emptyObjectMarker: unique symbol;
export type EmptyObject = { [emptyObjectMarker]?: never };

/**
 * Contributes no keys to an intersection.
 */
export type NoProperties = Record<never, never>;

export type AnyObject = Record<string, unknown>;

/**
 * Strips readonly from every field, one level deep.
 */
export type Mutable<T> = { -readonly [K in keyof T]: T[K] };

type Primitive = string | number | boolean | bigint | symbol | null | undefined;

/**
 * Recursively rewrites every object in `T` as a type literal.
 *
 * An `interface` type carries no implicit index signature, so it will fail to extend
 * a `Record`, E.G.:
 *
 * ```ts
 * interface Foo { a: string }
 * Foo extends Record<string, string> // false
 * ```
 *
 * Mapping the type produces an object literal, which does have an implicit index signature:
 *
 * ```ts
 * interface Foo { a: string }
 * WidenInterfaces<Foo> // -> { a: string }
 * WidenInterfaces<Foo> extends Record<string, string> // true
 * ```
 */
export type WidenInterfaces<T> = T extends (...args: never[]) => unknown
  ? T
  : // An intersection carrying a primitive, such as `number & { expr: string }`, satisfies
    // `extends object` yet is still assignable to that primitive. Mapping it walks the primitive's
    // own members and yields methods such as `toFixed`, which no codec can take.
    T extends Primitive
    ? T
    : T extends object
      ? { [K in keyof T]: WidenInterfaces<T[K]> }
      : T;

/**
 * Recurses over a tuple to reverse it.
 */
export type ReverseTuple<TTuple extends readonly unknown[]> = TTuple extends readonly [
  infer THead,
  ...infer TRest,
]
  ? // Recurse the rest first and put the head element last, which reverses the order.
    [...ReverseTuple<TRest>, THead]
  : [];

/**
 * Omits a property from all values in a union.
 */
export type DistributiveOmit<Props, Keys extends PropertyKey> = Props extends unknown
  ? Omit<Props, Keys>
  : never;
