import type {
  AnyParamsSerializer,
  AnyQuerySerializer,
  ParamsSerializer,
  QuerySerializer,
} from '../serializers/types';
import type { AnyObject } from '../utils/types';

import { AduceError, AduceErrorKind } from './errors';

const ABSOLUTE_URL_RE = /^https?:\/\//i;

export type BuildUrlOptions = {
  baseURL: string | undefined;
  params: Record<string, string> | undefined;
  query: AnyObject | undefined;
  querySerializer: AnyQuerySerializer;
  paramsSerializer: AnyParamsSerializer;
};

export const buildURL = (path: string, options: BuildUrlOptions): URL => {
  const { baseURL, params, query, querySerializer, paramsSerializer } = options;

  const encodeParams = (paramsSerializer as ParamsSerializer).encode;
  const encodeQuery = (querySerializer as QuerySerializer).encode;

  const substitutedPath = params ? encodeParams(path, params) : path;

  let url: URL;

  if (ABSOLUTE_URL_RE.test(substitutedPath)) {
    url = new URL(substitutedPath);
  } else if (baseURL) {
    const normalizedBase = baseURL.endsWith('/') ? baseURL : `${baseURL}/`;
    const normalizedPath = substitutedPath.startsWith('/')
      ? substitutedPath.slice(1)
      : substitutedPath;

    url = new URL(normalizedPath, normalizedBase);
  } else {
    throw new AduceError(`Invalid URL "${substitutedPath}". Pass a baseURL or an absolute URL.`, {
      kind: AduceErrorKind.Http,
    });
  }

  if (query) {
    const queryString = encodeQuery(query);

    if (queryString) {
      url.search = url.search ? `${url.search.slice(1)}&${queryString}` : queryString;
    }
  }

  return url;
};
