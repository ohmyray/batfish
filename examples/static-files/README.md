# Static files deployed to URLs

- Places non-page files within the pages directory in order to deploy them to specific URLs.
  Then uses those files within pages.
- Uses the [`pages.copy`] configuration option to cause files that would otherwise be processed as pages to be treated as static files that should be copied into the output directory.
- Uses the [`pages.ignore`] configuration option to cause non-page files within the pages directory, which would otherwise be copied as-is to the output directory, to be ignored.

[`pages.copy`]: ../../docs/configuration.md#pagescopy

[`pages.ignore`]: ../../docs/configuration.md#pagesignore
