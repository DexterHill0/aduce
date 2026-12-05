import { ContentType, getMimeType } from '@aduce/aduce';

const DEFAULT_QUALITY = 1;

const parseQuality = (part: string): number => {
  const match = /;\s*q=([\d.]+)/i.exec(part);

  if (!match?.[1]) {
    return DEFAULT_QUALITY;
  }

  const quality = Number.parseFloat(match[1]);

  return Number.isNaN(quality) ? DEFAULT_QUALITY : quality;
};

export const parseAccept = (accept: string | null | undefined): readonly string[] => {
  if (!accept) {
    return [ContentType.Json];
  }

  const candidates = accept
    .split(',')
    .map((part) => ({ mimeType: getMimeType(part), quality: parseQuality(part) }))
    .filter(({ mimeType, quality }) => mimeType !== '' && quality > 0 && !mimeType.includes('*'))
    .sort((left, right) => right.quality - left.quality)
    .map(({ mimeType }) => mimeType);

  return candidates.length > 0 ? candidates : [ContentType.Json];
};
