declare const BRAND_SYMBOL: unique symbol;

export type Brand<TBrand, T> = T extends infer X ? X & { readonly [BRAND_SYMBOL]: TBrand } : never;
