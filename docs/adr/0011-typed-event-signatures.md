# ADR 0011: Typed event signatures for Cordis and EventBus

## Context

Lifecycle event signatures were declared only inside the `cordis` module
augmentation in `packages/types/src/services.ts`, while `BatfishEventBusContract`
accepted `(event: string, ...args: any[])`. Known events therefore had no type
checking through `batfishEvents`, and the exported `BatfishCordisEventMap`
drifted from the actual event list.

## Decision

- Add `BatfishCordisEventSignatures` in `packages/types/src/events.ts` containing
  all built-in Batfish lifecycle events (including content, build, render,
  optimize, eco, and legacy runtime events).
- Make the `cordis` `Events` augmentation extend
  `BatfishCordisEventSignatures`, so context events and the event bus share one
  declaration.
- Add `BatfishEventName`, `BatfishEventArgs<E>`, and
  `BatfishEventHandler<E>`. Known lifecycle event names resolve to the exact
  parameter tuple; unknown extension event names fall back to `any[]` so
  third-party plugins can still broadcast custom events.
- Update `BatfishEventBusContract` and `BatfishEventBus` to use these generic
  types. Existing runtime behavior (Cordis `parallel` dispatch, idempotent
  disposers, `AggregateError` wrapping) is unchanged.

## Consequences

- Built-in event emit/subscribe calls are type-checked end to end.
- Event signature declarations no longer live only inside the module
  augmentation; adding a built-in event updates the context and event bus
  together.
- Extension events remain unrestricted at the type level, keeping the event bus
  open for plugin-specific broadcasts.
