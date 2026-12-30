# ADR 0001: RspackBridge compiler hook tap lifecycle

## Context

Rspack compiler hooks are tapped directly through `compiler.hooks[hook].tap*()`.
The hook API has no native `untap` method. If plugins tap compiler hooks
themselves, Cordis unmount cannot guarantee cleanup and hot reloads leak
listeners. `buildOrchestrator` and future business plugins must not import
`@rspack/core` directly.

## Decision

`BatfishRspack` (Cordis service token `batfishRspack`) is the only service
allowed to touch Rspack APIs. It wraps semantic plugin constructors, compiler
creation, compilation, watch mode, and `tapCompilerHook(...)`.

`tapCompilerHook` registers the hook tap and returns a handle. When an effect
owner (`effectContext` or the service context) is supplied, the handle is bound
through `ctx.effect(() => () => handle.dispose())`. Disposal removes only the
matching `{ name, fn }` tap from `hook.taps`, clears the derived
`_allStageTaps` cache when present, and is idempotent.

## PoC verification

Real Rspack compiler (temporary entry, development mode), tapping `afterEmit`:

| Phase | `hook.taps.length` | Tap calls |
| --- | ---: | ---: |
| Plugin mounted, before compile | 1 | 0 |
| First compile | 1 | 1 |
| Plugin disposed | 0 | 1 |
| Second compile after unmount | 0 | 1 |

The second compile confirms the removed tap is not invoked and the compiler
remains usable.

## Fallback

If a future Rspack version no longer exposes mutable `hook.taps` or otherwise
breaks reliable removal, `RspackBridge` must degrade to a stable dispatcher
wrapper with an internal listener map (and compiler rebuild when necessary).
`BuildOrchestrator` must observe that degraded path rather than assuming native
untap semantics.
