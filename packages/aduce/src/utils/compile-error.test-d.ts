import { expectTypeOf, test } from 'vitest';

import type { CompileError, IsCompileError, ShownError } from './compile-error';

type Refusal = CompileError<'nope'>;

test('a compile error is recognised as one, shown or bare', () => {
  expectTypeOf<IsCompileError<Refusal>>().toEqualTypeOf<true>();
  expectTypeOf<IsCompileError<ShownError<Refusal>>>().toEqualTypeOf<true>();
});

test('a compile error is refused by an indexed type', () => {
  // An index signature is how a consumer absorbs a refusal without noticing. Both forms have to
  // deny it, as `ShownError` is what reaches the call site.
  expectTypeOf<Refusal>().not.toExtend<Record<string, unknown>>();
  expectTypeOf<ShownError<Refusal>>().not.toExtend<Record<string, unknown>>();
  expectTypeOf<ShownError<Refusal>>().not.toExtend<{ [key: string | symbol]: unknown }>();
});

test('a shown error carries the message it was given', () => {
  expectTypeOf<ShownError<Refusal>['aduce:error']>().toEqualTypeOf<'nope'>();
});

test('an ordinary type carrying an `error` field is not one', () => {
  // `IsCompileError` is applied to body types a caller wrote, so a key they might use themselves
  // would report a refusal that was never raised, and `WritableBody` would skip its codec check.
  expectTypeOf<IsCompileError<{ error: string }>>().toEqualTypeOf<false>();
});
