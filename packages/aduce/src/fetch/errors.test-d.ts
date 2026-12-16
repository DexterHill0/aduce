import { expectTypeOf, test } from 'vitest';
import { AduceError, AduceErrorKind, type PluginError } from './errors';

type Details = { code: string };

test('defaults `TStatus` to `number`, so naming only the details is unchanged', () => {
  expectTypeOf<AduceError<Details>['status']>().toEqualTypeOf<number>();
  expectTypeOf<AduceError<Details>>().toEqualTypeOf<AduceError<Details, number>>();
  expectTypeOf<PluginError<Details>>().toExtend<AduceError<Details>>();
});

test('narrows `status` to the statuses supplied', () => {
  expectTypeOf<AduceError<Details, 404>['status']>().toEqualTypeOf<404>();
  expectTypeOf<AduceError<Details, 404 | 410>['status']>().toEqualTypeOf<404 | 410>();
});

test('is covariant in `TStatus`, so a narrowed error is still an `AduceError`', () => {
  expectTypeOf<AduceError<Details, 404>>().toExtend<AduceError<Details>>();
  expectTypeOf<AduceError<Details, 404>>().toExtend<AduceError<Details, 404 | 410>>();

  // The reverse fails, which is what makes the narrowing worth having.
  expectTypeOf<AduceError<Details>>().not.toExtend<AduceError<Details, 404>>();
  expectTypeOf<AduceError<Details, 404 | 410>>().not.toExtend<AduceError<Details, 404>>();
});

test('infers `TStatus` from the response it is given', () => {
  const plain = new AduceError<Details>('failed', {
    kind: AduceErrorKind.Http,
    response: new Response(),
  });

  expectTypeOf(plain.status).toEqualTypeOf<number>();

  const narrowed = new AduceError<Details, 404>('failed', {
    kind: AduceErrorKind.Http,
    response: new Response(null, { status: 404 }) as Response & { readonly status: 404 },
  });

  expectTypeOf(narrowed.status).toEqualTypeOf<404>();
});

test('leaves the response-bound fields off a failure that never got one', () => {
  const error = new AduceError('network down', { kind: AduceErrorKind.Network });

  expectTypeOf(error.response).toEqualTypeOf<Response | undefined>();
  expectTypeOf(error.status).toEqualTypeOf<number>();
});
