import { expectTypeOf, test } from 'vitest';
import { z } from 'zod';
import type { DefaultContentType } from '../http/content-type';
import { HttpMethod } from '../http/method';
import { HttpStatus } from '../http/status';
import type { RequestContext } from '../plugins/context';
import type { DefaultParamsSerializer } from '../serializers/params';
import type { DefaultQuerySerializer } from '../serializers/query';
import type { CaptureEnvelope, RequestEnvelope } from './execute';
import { fetch } from './fetch';
import type { RequestOptions } from './options';

const schemas = {
  response: z.object({ id: z.string() }),
  error: z.object({ code: z.string() }),
};

const captureCall = <const TCapture extends readonly number[] | true>(capture: TCapture) =>
  fetch('/items', { baseUrl: 'https://api.test', method: HttpMethod.Get, capture, schemas });

test('a capture list narrows the status it resolves with', () => {
  expectTypeOf(captureCall([HttpStatus.NotFound, HttpStatus.Gone])).resolves.toEqualTypeOf<
    CaptureEnvelope<
      { id: string },
      { code: string },
      typeof HttpStatus.NotFound | typeof HttpStatus.Gone
    >
  >();

  // `true` admits a status `HttpStatus` does not name, so it cannot claim to be narrower.
  expectTypeOf(captureCall(true)).resolves.toEqualTypeOf<
    CaptureEnvelope<{ id: string }, { code: string }, number>
  >();
});

test('a call without `capture` resolves the request envelope', () => {
  expectTypeOf(
    fetch('/items', { baseUrl: 'https://api.test', method: HttpMethod.Get, schemas }),
  ).resolves.toEqualTypeOf<RequestEnvelope<{ id: string }>>();
});

test('narrows the data from the error, in both directions', async () => {
  const { data, error } = await captureCall([HttpStatus.NotFound, HttpStatus.Gone]);

  if (error) {
    expectTypeOf(data).toEqualTypeOf<null>();
    expectTypeOf(error.status).toEqualTypeOf<typeof HttpStatus.NotFound | typeof HttpStatus.Gone>();
    expectTypeOf(error.details).toEqualTypeOf<{ code: string } | undefined>();

    return;
  }

  expectTypeOf(data).toEqualTypeOf<{ id: string }>();
});

test('reaches the response and request without a null check, on both arms', async () => {
  const captured = await captureCall([HttpStatus.NotFound]);

  expectTypeOf(captured.response).toEqualTypeOf<Response>();
  expectTypeOf(captured.request).toEqualTypeOf<RequestContext>();

  if (captured.error) {
    // A captured error always carries the response the status came on, unlike a thrown one.
    expectTypeOf(captured.error.response).toEqualTypeOf<Response>();
    expectTypeOf(captured.error.request).toEqualTypeOf<RequestContext>();
  }
});

// Asserted on the options rather than on a `fetch` call, as passing both `passthrough` and
// `capture` is two errors at once and a single `@ts-expect-error` can only cover one of them.
type OptionsFor<TPassthrough extends boolean> = RequestOptions<
  DefaultContentType,
  readonly [DefaultContentType],
  readonly [],
  undefined,
  undefined,
  undefined,
  DefaultQuerySerializer,
  undefined,
  DefaultParamsSerializer,
  TPassthrough
>;

test('offers `capture` only when `passthrough` is off', () => {
  expectTypeOf<OptionsFor<false>>().toHaveProperty('capture');
  expectTypeOf<OptionsFor<true>>().not.toHaveProperty('capture');
});

test('a direct call may label itself, but not name a route it has no client for', () => {
  expectTypeOf<OptionsFor<false>>().toHaveProperty('label');
  expectTypeOf<OptionsFor<false>>().not.toHaveProperty('routeName');
});
