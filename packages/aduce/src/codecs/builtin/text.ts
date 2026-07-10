import { defineCodec } from '@/codecs/define';
import { ContentType } from '@/constants';

export const textCodec = defineCodec({
  id: 'aduce:core/text-codec',
  name: 'Text codec',
  description: 'Aduce built-in codec for all text mime types.',
  mimeTypes: ['text/*', ContentType.Xml, ContentType.Xhtml, ContentType.Svg],
  serialize: (body: string) => body,
  deserialize: (response) => response.text(),
});
