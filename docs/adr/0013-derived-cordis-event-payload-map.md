# ADR 0013: Derived Cordis event payload map

## Context

After unifying event signatures in `BatfishCordisEventSignatures`, the legacy
exported `BatfishCordisEventMap` still listed only a subset of events and could
drift from the actual signatures.

## Decision

- Define `BatfishCordisEventMap` as a mapped type over
  `keyof BatfishCordisEventSignatures`.
- Map each event to its first argument when present, or `undefined` for
  argument-less events. Multi-argument events retain their full tuple through
  `BatfishCordisEventSignatures` / `BatfishEventArgs`.
- Keep the exported name and single-value payload shape for compatibility.

## Consequences

- The payload map covers every built-in lifecycle event automatically and no
  longer needs manual maintenance.
- Existing consumers indexing single-argument events keep the same value types;
  events with multiple arguments expose their first argument in the legacy map
  and should use the signature map for full payload typing.
