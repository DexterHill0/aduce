export declare const BRAND_SYMBOL: unique symbol;

export type Brand<TBrand, T> = T & { readonly [BRAND_SYMBOL]: TBrand };
