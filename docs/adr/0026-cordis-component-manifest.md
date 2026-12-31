# ADR 0026: Cordis built-in component manifest

## Context

The kernel, command registry, and package entry point each imported the same
core services and built-in plugins. The production plugin profile was declared
twice (in `kernel.ts` and `command-registry.ts`), so adding or reordering a
built-in plugin required parallel edits in multiple composition roots.

## Decision

- Add `cordis/components.ts` as the single manifest for:
  - core service classes mounted by the kernel;
  - shared plugins (`commonPlugins`);
  - production and development built-in plugin profiles;
  - command entry plugins and the public re-export surface.
- `kernel.ts` imports `coreServices`, `commonPlugins`, and `productionPlugins`
  instead of maintaining its own lists.
- `command-registry.ts` reuses the shared `productionPlugins` and
  `developmentPlugins` arrays and the shared command plugin map.
- `cordis/index.ts` re-exports service and plugin classes from the manifest
  instead of importing them separately.

## Consequences

- Composition profiles have one source of truth, and command resolution
  returns the same profile array objects used by the kernel.
- Adding a built-in service/plugin now has one registration point plus the
  existing type/export surface.
- Runtime behavior and command defaults are unchanged; focused manifest tests
  cover uniqueness and profile reuse.
