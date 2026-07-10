export const mergeHeaders = (
  ...sources: readonly (HeadersInit | Record<string, string | undefined> | undefined)[]
): Record<string, string> => {
  const merged: Record<string, string> = {};

  for (const source of sources) {
    if (!source) {
      continue;
    }

    if (source instanceof Headers) {
      source.forEach((value, key) => {
        merged[key] = value;
      });

      continue;
    }

    const entries = Array.isArray(source) ? source : Object.entries(source);

    for (const [key, value] of entries) {
      if (value !== undefined) {
        merged[key] = value;
      }
    }
  }

  return merged;
};
