---
title: CLI reference
description: Available npm scripts and Batfish CLI commands.
---

## npm scripts

| Script | Command | Description |
| --- | --- | --- |
| `npm run dev` | `batfish start` | Start the development server |
| `npm run build` | `batfish build` | Build the static site into `_batfish_site/` |
| `npm run preview` | `batfish serve-static` | Serve the production build locally |

## Direct CLI usage

You can run Batfish commands through the local binary:

```bash
npx batfish --help
npx batfish start --port 8080
npx batfish build
```

Pass `--config` to use a configuration file outside the project root:

```bash
npx batfish build --config path/to/batfish.config.mjs
```

See the [Batfish CLI documentation](https://github.com/ohmyray/batfish/blob/main/docs/cli.md) for every command and option.
