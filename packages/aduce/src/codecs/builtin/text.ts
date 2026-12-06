import { ContentType } from '../../http/content-type';
import { defineCodec } from '../define';

export const textCodec = defineCodec({
  id: 'aduce:core/text-codec',
  name: 'Text codec',
  description: 'Aduce built-in codec for all text mime types.',
  mimeTypes: [
    { type: 'text', subtype: { wildcard: true } },
    ContentType.Xml,
    ContentType.Xhtml,
    ContentType.Svg,
  ],
  serialize: (body: string) => body,
  deserialize: (source) => source.text(),
});
