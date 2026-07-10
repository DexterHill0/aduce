export type UnionToIntersection<TUnion> = (
  TUnion extends unknown ? (value: TUnion) => void : never
) extends (value: infer TIntersection) => void
  ? TIntersection
  : never;

export type ElementType<TArray> = TArray extends readonly (infer TElement)[] ? TElement : never;

export type Prettify<T> = { [K in keyof T]: T[K] } & {};

declare const emptyObjectMarker: unique symbol;
export type EmptyObject = { [emptyObjectMarker]?: never };
export type IsEmptyObject<T> = keyof T extends never ? true : false;

export type AnyObject = Record<string, unknown>;

export type EmptyRecord = Record<never, never>;

export type RemoveEmptyString<T> = T extends string ? ('' extends T ? never : T) : T;

/**
 * Strips readonly from every field, one level deep.
 */
export type Mutable<T> = { -readonly [K in keyof T]: T[K] };

export type WidenInterfaces<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends readonly (infer TItem)[]
    ? readonly WidenInterfaces<TItem>[]
    : T extends object
      ? { [K in keyof T]: WidenInterfaces<T[K]> }
      : T;

export type ReverseTuple<TTuple extends readonly unknown[]> = TTuple extends readonly [
  infer THead,
  ...infer TRest,
]
  ? [...ReverseTuple<TRest>, THead]
  : [];
