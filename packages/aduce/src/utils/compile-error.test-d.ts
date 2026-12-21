import { expectTypeOf, test } from 'vitest';

import type { CompileError, IsCompileError } from './compile-error';

test('a compile error is recognised as one', () => {
  expectTypeOf<IsCompileError<CompileError<'nope'>>>().toEqualTypeOf<true>();
});

test('an ordinary type carrying an `error` field is not one', () => {
  // `IsCompileError` is applied to body types a caller wrote, so a key they might use themselves
  // would report a refusal that was never raised, and `WritableBody` would skip its codec check.
  expectTypeOf<IsCompileError<{ error: string }>>().toEqualTypeOf<false>();
});
