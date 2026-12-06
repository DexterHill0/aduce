import { ContentType } from '../../http/content-type';
import { defineCodec } from '../define';

export const formUrlEncodedCodec = defineCodec({
  id: 'aduce:core/form-urlencoded-codec',
  name: 'URL encoded form codec',
  description: 'Aduce built-in codec for URL encoded form data.',
  mimeTypes: [ContentType.FormUrlEncoded],
  serialize: (body: URLSearchParams | Readonly<Record<string, string>>) =>
    body instanceof URLSearchParams ? body.toString() : new URLSearchParams(body).toString(),
  deserialize: async (source) => {
    const text = await source.text();

    return Object.fromEntries(new URLSearchParams(text));
  },
});
