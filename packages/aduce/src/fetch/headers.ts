export const mergeHeaders = (
  ...sources: readonly (HeadersInit | Record<string, string | undefined> | undefined)[]
): Headers => {
  const merged = new Headers();

  for (const source of sources) {
    if (!source) {
      continue;
    }

    if (source instanceof Headers) {
      source.forEach((value, key) => {
        merged.set(key, value);
      });

      continue;
    }

    const entries = Array.isArray(source) ? source : Object.entries(source);

    for (const [key, value] of entries) {
      if (value !== undefined) {
        merged.set(key, value);
      }
    }
  }

  return merged;
};
