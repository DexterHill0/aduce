/**
 * Declarations for `negotiator`, which has none of its own. `@types/negotiator` is a major version
 * behind.
 */
declare module 'negotiator' {
  type NegotiatorRequest = {
    readonly headers: {
      readonly accept?: string | undefined;
    };
  };

  class Negotiator {
    constructor(request: NegotiatorRequest);
    mediaType(available: readonly string[]): string | undefined;
    mediaTypes(available?: readonly string[]): string[];
  }

  export = Negotiator;
}
