import { DEFAULT_PRODUCES } from '@aduce/aduce';
import Negotiator from 'negotiator';

import { NotAcceptableError } from './errors';

/**
 * `negotiator` reads the header off a request, and takes an absent/undefined one as a wildcard.
 */
const negotiatorFor = (acceptHeaderValue: string | null | undefined): Negotiator =>
  new Negotiator({ headers: { accept: acceptHeaderValue || undefined } });

/**
 * The mime types a request will take, most preferred first, wildcards included.
 */
export const parseAcceptHeader = (value: string | null | undefined): readonly string[] =>
  negotiatorFor(value).mediaTypes();

/**
 * The mime a route answers a request with.
 *
 * An accept header with a mime the route cannot respond with is a 406.
 */
export const resolveAccept = (
  acceptHeaderValue: string | null | undefined,
  produces: readonly string[] | undefined,
): string => {
  const negotiated = negotiatorFor(acceptHeaderValue).mediaType(produces ?? DEFAULT_PRODUCES);

  if (negotiated === undefined) {
    throw new NotAcceptableError(acceptHeaderValue ?? '');
  }

  return negotiated;
};
