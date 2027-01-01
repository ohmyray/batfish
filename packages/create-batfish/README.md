# @israyyo/create-batfish

Create a simple documentation site powered by Batfish.

## Usage

```bash
npm create @israyyo/batfish@latest my-docs
```

Or with pnpm, Yarn, or Bun:

```bash
pnpm create @israyyo/batfish my-docs
yarn create @israyyo/batfish my-docs
bun create @israyyo/batfish my-docs
```

The generated project includes:

- A Markdown documentation layout with sidebar navigation and a table of contents
- Responsive light and dark styles
- Example guide and reference pages
- A styled 404 page and favicon
- A minimal `batfish.config.mjs` and npm scripts for development, building, and preview

## Options

```text
npm create @israyyo/batfish@latest [directory] [options]

Options
  --title <title>   Site title shown in the header and document title
  --vue             Scaffold a Vue single-file component documentation site
  --framework <name> Docs framework: react (default) or vue
  --install         Install dependencies after creating the project
  -h, --help        Show this help message
  -v, --version     Show the create-batfish version
```

After scaffolding:

```bash
cd my-docs
npm install
npm run dev
```

Run `npm run build` to generate the static site in `_batfish_site/`, or
`npm run preview` to serve the production build locally.

To scaffold the Vue docs template instead of the default React template, pass `--vue`
(or `--framework vue`). The Vue starter sets `framework: 'vue'`, uses a Vue SFC for the
Markdown layout, and includes a `.vue` single-file component page example.
