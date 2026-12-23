/**
 * The type-level helpers the other packages build on. It's published so their declarations can name
 * the types, rather than duplicating them. A consumer should never use these as they are subject to
 * change at any time.
 *
 * Other packages referenced internal aduce types via a tsconfig `path` directly into the source files
 * of the `aduce` package. Because it referenced the source file directly, the bundler would make
 * copies of every type used in that package. That led to duplicate definitions of every type used,
 * which is flaky at best and at worst completely broken because `Brand` would be duplicated and
 * have an entirely different symbol in one packages versus another, rendering them inoperable.
 *
 * Instead this internal export acts as a "public" entrypoint to the types to other packages need,
 * so they can reference them without relying on direct reference to source files.
 */

export type {
  BodySchemaIsIncompatibleWithCodec,
  MimesMismatchingSchema,
  ResponseSchemaIsIncompatibleWithCodec,
} from './codecs/resolve';
export type { Produces } from './fetch/negotiation';
export type { SchemasFor } from './fetch/schemas';
export type { AnyObject, NoProperties, OrError, Prettify } from './utils/types';
