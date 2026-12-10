import type { AnyCodec } from '@aduce/aduce';
import { ContentType, DEFAULT_PRODUCES, findCodecForMime, getMimeType } from '@aduce/aduce';

import { NotAcceptableError } from './errors';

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

/**
 * The mime a route answers a request with. The caller's preferences win in `q` order, then the
 * first declared mime.
 */
export const resolveAcceptedMimeType = (
  accept: string | null | undefined,
  produces: readonly string[] | undefined,
  codecs: readonly AnyCodec[] | undefined,
): string => {
  const declared = produces ?? DEFAULT_PRODUCES;
  const requested = parseAccept(accept).filter((mimeType) => declared.includes(mimeType));

  // Falls through to the rest of `produces`, so a declared mime with no codec is skipped.
  for (const mimeType of [...requested, ...declared]) {
    if (findCodecForMime(codecs, mimeType)) {
      return mimeType;
    }
  }

  // Nothing declared can be encoded, so no `response.as` could answer either.
  throw new NotAcceptableError(accept ?? '');
};
