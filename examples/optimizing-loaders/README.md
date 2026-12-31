# Custom Webpack and Babel stuff

- Uses [image-webpack-loader] to optimize images.
  To accomplish this, takes advantage of the [`fileLoaderExtensions`] and [`webpack.loaders`] configuration options.
- Uses a minimal bundle of Lodash, enabled by [babel-plugin-lodash] and [lodash-webpack-plugin].
  To accomplish this, takes advantage of the [`webpack.plugins`] and [`babel.plugins`] configuration options.

[image-webpack-loader]: https://github.com/tcoopman/image-webpack-loader

[`fileloaderextensions`]: ../../docs/configuration.md#fileloaderextensions

[`webpack.loaders`]: ../../docs/configuration.md#webpackloaders

[`webpack.plugins`]: ../../docs/configuration.md#webpackplugins

[`babel.plugins`]: ../../docs/configuration.md#babelplugins

[babel-plugin-lodash]: https://github.com/lodash/babel-plugin-lodash

[lodash-webpack-plugin]: https://github.com/lodash/lodash-webpack-plugin
