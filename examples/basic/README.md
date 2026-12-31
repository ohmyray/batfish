# Some Basic Batfish

A typical basic Batfish setup.

- Includes two styles via the [`styles`] configuration option, one at an external URL and one local, within the project directory.
- Defines a `PageShell` component, which translates each page's front matter into `<title>` and `<meta>` tags, using [react-helmet].
- Specifies a `MarkdownWrapper` component that sends Markdown pages' front matter to the `PageShell` and wraps Markdown content in a class that applies typographic styles. This is configured with [`markdown`].
- Exemplifies a JavaScript page and a Markdown page.
- Shows both pages using their front matter via `props.frontMatter`.

[`styles`]: ../../docs/configuration.md#styles
[`markdown`]: ../../docs/configuration.md#markdown
[react-helmet]: https://github.com/nfl/react-helmet
