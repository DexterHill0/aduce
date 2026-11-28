declare const BRAND_SYMBOL: unique symbol;

// Distributive over its input.
export type Brand<TBrand, T> = T extends infer X ? X & { readonly [BRAND_SYMBOL]: TBrand } : never;
