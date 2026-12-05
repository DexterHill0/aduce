import { defaultParamsSerializer } from '../serializers/params';
import { defaultQuerySerializer } from '../serializers/query';
import type {
  AnyParamsSerializer,
  AnyQuerySerializer,
  ParamsSerializer,
  QuerySerializer,
  Serializers,
} from '../serializers/types';
import type { AnyObject } from '../utils/types';

const ABSOLUTE_URL_RE = /^https?:\/\//i;

/**
 * Stands in for the origin when there isn't one, as `URL` cannot hold a relative URL.
 */
export const RELATIVE_ORIGIN = 'https://aduce.invalid';

/**
 * Removes the placeholder relative origin from a URL if there was one. Must return a
 * string not another `URL` as `URL` is unable to hold a relative URL.
 */
export const toRequestTarget = (url: URL): string =>
  url.origin === RELATIVE_ORIGIN ? `${url.pathname}${url.search}` : url.toString();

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
    // A base that is only a path gets the placeholder origin, as `URL` rejects it otherwise.
    const absoluteBase = ABSOLUTE_URL_RE.test(normalizedBase)
      ? normalizedBase
      : new URL(normalizedBase, RELATIVE_ORIGIN).toString();

    url = new URL(normalizedPath, absoluteBase);
  } else {
    url = new URL(substitutedPath, RELATIVE_ORIGIN);
  }

  if (query) {
    const queryString = encodeQuery(query);

    if (queryString) {
      url.search = url.search ? `${url.search.slice(1)}&${queryString}` : queryString;
    }
  }

  return url;
};


export type UrlSource = {
  readonly baseUrl?: string;
  readonly params?: Record<string, string> | undefined;
  readonly query?: AnyObject | undefined;
  readonly serializers?: Serializers<AnyQuerySerializer, AnyParamsSerializer> | undefined;
};

/**
 * Builds a path's URL from a request's own options.
 */
export const urlFor = (path: string, source: UrlSource): URL =>
  buildURL(path, {
    baseURL: source.baseUrl,
    params: source.params,
    query: source.query,
    querySerializer: source.serializers?.query ?? defaultQuerySerializer,
    paramsSerializer: source.serializers?.params ?? defaultParamsSerializer,
  });
