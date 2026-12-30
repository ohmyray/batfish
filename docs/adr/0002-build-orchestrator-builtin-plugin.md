# ADR 0002: BuildOrchestrator as a built-in plugin

## Context

`createApp` previously owned command-specific configuration defaults, the
command plugin table, and the startup sequence that ran the build command.
Build coordination was coupled to the kernel entry point, so build flow changes
always touched kernel code.

## Decision

- Split the Cordis composition root into a minimal kernel
  (`packages/core/src/cordis/kernel.ts`) and an entry-layer command registry
  (`packages/core/src/cordis/command-registry.ts`).
- The kernel creates the Cordis context, validates SiteConfig, mounts core
  services plus built-in plugins, and exposes `runtime.start()` for the entry
  layer to call. It contains no command-specific branches or production
  defaults.
- `BatfishBuildOrchestrator` is a built-in Cordis service plugin
  (`batfishBuildOrchestrator`) that owns the build pipeline and a `run()`
  method. The `batfish-build` command plugin is now a thin trigger that
  injects the orchestrator and calls `run()`.
- Command defaults (`build` production, `write-babelrc` temp-directory policy)
  live in the entry-layer command registry.

## Consequences

The composer entry (`createApp`) keeps the legacy EventEmitter facade and
public behavior, while the kernel only knows services, built-in plugins, user
plugins, and one command plugin descriptor. Build coordination can evolve or
be replaced without changing kernel startup. P3 can now move the first business
stage behind an injected service/effect contract.
