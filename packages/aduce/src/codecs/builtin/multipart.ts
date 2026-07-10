import { defineCodec } from '@/codecs/define';
import { ContentType, HttpHeader } from '@/constants';

export const multipartFormDataCodec = defineCodec({
  id: 'aduce:core/multipart-form-data-codec',
  name: 'Multipart form data codec',
  description:
    'Aduce built-in codec for multipart form data. Serializing drops the content-type header so the platform can regenerate it with a multipart boundary.',
  mimeTypes: [ContentType.MultipartFormData],
  serialize: (body: FormData, context) => {
    context.headers.delete(HttpHeader.ContentType);

    return body;
  },
  deserialize: (response) => response.formData(),
});
