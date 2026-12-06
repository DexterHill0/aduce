import type { ErrorContext, RequestContext } from '../plugins/context';
import type { MergedHook } from '../plugins/registry';
import type { OnErrorHook, OnRequestHook, OnResponseHook, OnSuccessHook } from '../plugins/types';
import { AduceErrorKind, toAduceError } from './errors';

export const runRequestHooks = async (
  hooks: MergedHook<OnRequestHook>,
  context: RequestContext,
): Promise<RequestContext> => {
  let nextContext = context;

  for (const onRequest of hooks) {
    if (onRequest) {
      try {
        const result = await onRequest(nextContext);

        if (result) {
          nextContext = result;
        }
      } catch (cause) {
        throw toAduceError(cause, AduceErrorKind.Plugin, 'An onRequest hook threw an error.', {
          request: nextContext,
        });
      }
    }
  }

  return nextContext;
};

export const runResponseHooks = async (
  hooks: MergedHook<OnResponseHook>,
  response: Response,
  request: RequestContext,
): Promise<Response> => {
  let nextResponse = response;

  for (const onResponse of hooks) {
    if (onResponse) {
      try {
        const result = await onResponse({ response: nextResponse, request });

        if (result instanceof Response) {
          nextResponse = result;
        } else if (result) {
          nextResponse = result.response;
        }
      } catch (cause) {
        throw toAduceError(cause, AduceErrorKind.Plugin, 'An onResponse hook threw an error.', {
          request,
          response: nextResponse,
        });
      }
    }
  }

  return nextResponse;
};

export const runSuccessHooks = async (
  hooks: MergedHook<OnSuccessHook>,
  data: unknown,
  response: Response,
  request: RequestContext,
): Promise<void> => {
  for (const onSuccess of hooks) {
    if (onSuccess) {
      try {
        await onSuccess({ data, response, request });
      } catch (cause) {
        throw toAduceError(cause, AduceErrorKind.Plugin, 'An onSuccess hook threw an error.', {
          request,
          response,
        });
      }
    }
  }
};

export const runErrorHooks = async (
  hooks: MergedHook<OnErrorHook>,
  context: ErrorContext,
): Promise<void> => {
  for (const onError of hooks) {
    if (onError) {
      try {
        await onError(context);
      } catch (cause) {
        throw toAduceError(cause, AduceErrorKind.Plugin, 'An onError hook threw an error.', {
          request: context.request,
          ...(context.response ? { response: context.response } : {}),
        });
      }
    }
  }
};
