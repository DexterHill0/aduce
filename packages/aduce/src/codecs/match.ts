import { isMimePattern, mimePatternMatches, parseMime } from '@/codecs/mime';
import type { AnyCodec } from '@/codecs/types';

import { DEFAULT_CODECS } from './builtin/defaults';

export const getMimeType = (contentType: string | null | undefined): string => {
  if (!contentType) {
    return '';
  }

  return contentType.split(';')[0]?.trim().toLowerCase() ?? '';
};

export const codecMatchesExactly = (codec: AnyCodec, mimeType: string): boolean =>
  codec.mimeTypes.some((matcher) => !isMimePattern(matcher) && matcher.toLowerCase() === mimeType);

export const codecMatchesPattern = (codec: AnyCodec, mimeType: string): boolean => {
  const parsed = parseMime(mimeType);

  if (!parsed) {
    return false;
  }

  return codec.mimeTypes.some(
    (matcher) => isMimePattern(matcher) && mimePatternMatches(matcher, parsed),
  );
};

/**
 * Codecs are checked against user codecs and defaults codecs, with user codecs coming first
 * so an override of a default is picked first. The array of codecs is simply every codec
 * available. It doesn't make any decisions about the what a given request can consume or
 * produce.
 *
 * Must match the `{@link FindCodecByMime}` behaviour, so the codec arrays are equal in types and
 * in logic.
 */
export const findCodecForMime = (
  userCodecs: readonly AnyCodec[] | undefined,
  mimeType: string,
): AnyCodec | undefined => {
  const codecs = [...DEFAULT_CODECS, ...(userCodecs ?? [])].reverse();

  return (
    codecs.find((codec) => codecMatchesExactly(codec, mimeType)) ??
    codecs.find((codec) => codecMatchesPattern(codec, mimeType))
  );
};
