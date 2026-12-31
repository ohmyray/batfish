# Glossary

- **SiteConfig**: validated build configuration (`SiteConfigInput` is accepted from config files and Node APIs).
- **Page**: a source page discovered under `pagesDirectory` and rendered to HTML.
- **Plugin**: a Cordis component mounted by Batfish; plugins consume services through `inject`.
- **Build**: the pipeline from page discovery through Rspack compilation and output.
- **Render**: conversion of page modules into layout-wrapped HTML.
- **Legacy aliases**: `BatfishConfig` and `BatfishConfigInput` remain supported aliases for `SiteConfig` and `SiteConfigInput`.

- **Kernel**: minimal Cordis runtime bootstrap exposing `runtime.start()`; owns no command-specific or business logic.
- **BuildOrchestrator**: built-in plugin service (`batfishBuildOrchestrator`) that coordinates the build pipeline and exposes `run()`.
- **ContentPlugin**: built-in plugin service (`batfishContent`) that owns page discovery caches and context-module generation; emits `batfish/content/before` and `batfish/content/after` and resets build caches via `batfish/build/before`.
- **HMRBridge**: development-only plugin service (`batfishHmr`) that forwards `batfish/reload` to the attached dev server, serializes compilations, and computes targeted reload events.
- **DevServerPlugin**: development-only orchestration plugin (`batfishDevServer`) that runs the start pipeline and attaches the dev server to HMRBridge.
- **OutputPlugin**: production-only plugin (`batfishOutput`) that owns final output tasks such as sitemap generation and temporary cleanup.
