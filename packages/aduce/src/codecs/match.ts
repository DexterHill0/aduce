import type { AnyCodec } from '@/codecs/types';

import { DEFAULT_CODECS } from './builtin/defaults';

const MIME_WILDCARD = '*';

export const getMimeType = (contentType: string | null | undefined): string => {
  if (!contentType) {
    return '';
  }

  return contentType.split(';')[0]?.trim().toLowerCase() ?? '';
};

const isWildcardPattern = (pattern: string): boolean => pattern.includes(MIME_WILDCARD);

const wildcardMatches = (pattern: string, mimeType: string): boolean => {
  const wildcardIndex = pattern.indexOf(MIME_WILDCARD);
  const prefix = pattern.slice(0, wildcardIndex);
  const suffix = pattern.slice(wildcardIndex + MIME_WILDCARD.length);

  return (
    mimeType.length >= prefix.length + suffix.length &&
    mimeType.startsWith(prefix) &&
    mimeType.endsWith(suffix)
  );
};

export const codecMatchesExactly = (codec: AnyCodec, mimeType: string): boolean =>
  codec.mimeTypes.some((pattern) => {
    const normalized = pattern.toLowerCase();

    return !isWildcardPattern(normalized) && normalized === mimeType;
  });

export const codecMatchesPattern = (codec: AnyCodec, mimeType: string): boolean =>
  codec.mimeTypes.some((pattern) => {
    const normalized = pattern.toLowerCase();

    return isWildcardPattern(normalized) && wildcardMatches(normalized, mimeType);
  });

/**
 * Built-in codecs come first and user-supplied ones.
 * The whole list is reversed so codecs later in the are checked first,
 * creating fallback-like behaviour.
 *
 * Must match the `{@link FindCodecByMime}` behaviour.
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
