# A miscellany exemplifying miscellaneous features

- Uses the [`data`] configuration property to create navigation and indexes.
- Uses `@israyyo/batfish/modules/md` to compile jsxtreme-markdown at build time within React components.
- Configuration includes a [`base`], so `@israyyo/batfish/modules/prefix-url` is used to appropriately prefix URLs for links.
- Includes Facebook `<meta>` tags in its generic page shell.
- Uses the [`origin`] configuration property so a `sitemap.xml` file is generated.
- Uses [jsxtreme-markdown-loader's `getWrapper` option](https://github.com/ohmyray/jsxtreme-markdown/tree/master/packages/jsxtreme-markdown-loader#getwrapper) to determine the Markdown page wrapper component based on its path.
- Exemplifies some conventions you might consider as your site grows:
  - Isolates [`data`] in their own module.
  - Implements wrapper components for specific content types, which wrap the generic page shell.

[`data`]: ../../docs/configuration.md#data
[`base`]: ../../docs/configuration.md#base
[`origin`]: ../../docs/configuration.md#origin
