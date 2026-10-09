import type { InferBodyFromSchema, InferRequestBody } from '@/codecs/resolve';
import type { AnyCodec } from '@/codecs/types';
import type { DefaultContentType } from '@/constants';
import type { AducePlugin } from '@/plugins/types';
import type { DefaultParamsSerializer } from '@/serializers/params';
import type { DefaultQuerySerializer } from '@/serializers/query';
import type { AnyParamsSerializer, AnyQuerySerializer, InferQueryType } from '@/serializers/types';
import type { StandardSchemaV1 } from '@/standard-schema';

import type { ERROR_SYMBOL } from './errors';
import type { HttpMethods } from './method';

export type UseContentTypeConfigOption = {
  [ERROR_SYMBOL]: 'Providing the `Content-Type` header is forbidden. Use the `contentType` config option instead, as this will provide stricter type checking.';
};

export type CommonHeaders = {
  readonly accept?: string;
  readonly authorization?: string;
  // Forbidden as the `contentType` option takes precedence.
  // Yes, someone could write `cOntent-type` or `CONTENT-TyPE`, or any other case variation, but
  // that's dumb anyway and it would just ovewritten by `contentType`
  readonly 'content-type'?: UseContentTypeConfigOption;
  readonly 'Content-Type'?: UseContentTypeConfigOption;
  readonly 'CONTENT-TYPE'?: UseContentTypeConfigOption;
};

export type CustomHeaders<THeaders extends Record<string, string> = Record<string, never>> =
  CommonHeaders & Readonly<THeaders> & Readonly<Record<string, string | undefined>>;

export type FetchEsque = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export type AduceSchemas<
  TBodySchema extends StandardSchemaV1 | undefined = undefined,
  TResponseSchema extends StandardSchemaV1 = StandardSchemaV1,
  TQuerySchema extends StandardSchemaV1 | undefined = StandardSchemaV1 | undefined,
  TErrorSchema extends StandardSchemaV1 | undefined = undefined,
> = {
  readonly body?: TBodySchema;
  readonly query?: TQuerySchema;
  readonly response: TResponseSchema;
  readonly error?: TErrorSchema;
};

export type InferErrorDetails<TErrorSchema extends StandardSchemaV1 | undefined> =
  TErrorSchema extends StandardSchemaV1 ? StandardSchemaV1.InferOutput<TErrorSchema> : unknown;

export type InferBody<
  TBodySchema extends StandardSchemaV1 | undefined,
  TCodecs extends readonly AnyCodec[],
  TContentType extends string,
> = TBodySchema extends StandardSchemaV1
  ? InferBodyFromSchema<StandardSchemaV1.InferInput<TBodySchema>, TCodecs, TContentType>
  : InferRequestBody<TCodecs, TContentType>;

export type AduceOptions<
  TContentType extends string = DefaultContentType,
  TCodecs extends readonly AnyCodec[] = readonly [],
  TResponseSchema extends StandardSchemaV1 = StandardSchemaV1,
  TBodySchema extends StandardSchemaV1 | undefined = undefined,
  TErrorSchema extends StandardSchemaV1 | undefined = undefined,
  TQuerySerializer extends AnyQuerySerializer = DefaultQuerySerializer,
  TQuerySchema extends StandardSchemaV1 | undefined = undefined,
  TParamSerializer extends AnyParamsSerializer = DefaultParamsSerializer,
  THeaders extends Record<string, string> = Record<string, never>,
> = Readonly<Omit<RequestInit, 'body' | 'headers' | 'method'>> & {
  readonly customFetchImpl?: FetchEsque;
  readonly contentType?: TContentType;
  readonly codecs?: TCodecs;
  readonly serializers?: {
    readonly query?: TQuerySerializer;
    readonly params?: TParamSerializer;
  };
  readonly plugins?: readonly AducePlugin[];
  readonly baseUrl?: string;
  readonly headers?: CustomHeaders<THeaders> | Headers;
  readonly body?: InferBody<TBodySchema, TCodecs, TContentType>;
  readonly query?: InferQueryType<TQuerySerializer, TQuerySchema>;
  readonly params?: Record<string, string>;
  readonly duplex?: 'full' | 'half';
  readonly method?: HttpMethods;
  readonly schema: AduceSchemas<TBodySchema, TResponseSchema, TQuerySchema, TErrorSchema>;
  /**
   * Defaults to true (throw an AduceError on failure). `.raw()` ignores this and always throws.
   */
  readonly throw?: boolean;
};

export const unvalidated = <T = unknown>(): StandardSchemaV1<T, T> => ({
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
