import type { StandardSchemaV1 } from '@standard-schema/spec';

export type HttpMethd =
  | 'GET'
  | 'POST'
  | 'PUT'
  | 'PATCH'
  | 'DELETE'
  | 'OPTIONS'
  | 'HEAD'
  | 'CONNECT'
  | 'TRACE';

export type FetchOptions = {
  //   timeout?: number;
  //   customFetchImpl?: FetchEsque;
  //   plugins?: BetterFetchPlugin[];
  baseURL?: string;
  throw?: boolean;
  auth?: Auth;
  headers?: CustomHeaders<Headers> | Headers;
  body?: Body;
  query?: Query;
  params?: Params;
  //   duplex?: 'full' | 'half';
  //   jsonParser?: (text: string) => Promise<any> | any;
  //   retry?: RetryOptions;
  //   retryAttempt?: number;
  method: HttpMethd;
  output?: StandardSchemaV1 | typeof Blob | typeof File;
  errorSchema?: StandardSchemaV1;
  disableValidation?: boolean;
  //   signal?: AbortSignal | null;
};
