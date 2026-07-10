import type { AnyParamsSerializer, AnyQuerySerializer } from '@/serializers/types';
import type { Brand } from '@/utils/brand';

export type QuerySerializerBrand = 'aduce:query-serializer/brand';

export const defineQuerySerializer = <const TSerializer extends AnyQuerySerializer>(
  serializer: TSerializer,
): Brand<QuerySerializerBrand, TSerializer> =>
  serializer as Brand<QuerySerializerBrand, TSerializer>;

export type ParamsSerializerBrand = 'aduce:params-serializer/brand';

export const defineParamsSerializer = <const TSerializer extends AnyParamsSerializer>(
  serializer: TSerializer,
): Brand<ParamsSerializerBrand, TSerializer> =>
  serializer as Brand<ParamsSerializerBrand, TSerializer>;
