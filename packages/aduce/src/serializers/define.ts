import type { ParamsSerializer, QuerySerializerShape } from '@/serializers/types';
import type { Brand } from '@/utils/brand';
import type { AnyObject } from '@/utils/types';

export type QuerySerializerBrand = 'aduce:query-serializer/brand';

/**
 * Creates a `QuerySerializer`. This is used to encode and decode data to and from
 * valid URL query parameters.
 *
 * Like a codec, a query serializer must be symmetric so a round trip results in the same
 * query params when deserialized.
 */
export const defineQuerySerializer = <TEncode extends AnyObject, TDecode extends TEncode>(
  serializer: QuerySerializerShape<TEncode, TDecode>,
): Brand<QuerySerializerBrand, QuerySerializerShape<TEncode, TDecode>> =>
  serializer as Brand<QuerySerializerBrand, QuerySerializerShape<TEncode, TDecode>>;

export type ParamsSerializerBrand = 'aduce:params-serializer/brand';

/**
 * Creates a `ParamsSerializer`. This is used to encode a URL containing path params
 * (`/:param/...`) and populate the values.
 */
export const defineParamsSerializer = <TParams extends AnyObject>(
  serializer: ParamsSerializer<TParams>,
): Brand<ParamsSerializerBrand, ParamsSerializer<TParams>> =>
  serializer as Brand<ParamsSerializerBrand, ParamsSerializer<TParams>>;
