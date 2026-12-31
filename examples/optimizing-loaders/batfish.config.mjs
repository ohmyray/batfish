import batfish from '../../dist/index.js';
import LodashModuleReplacementPlugin from 'lodash-webpack-plugin';
import babelPluginLodash from 'babel-plugin-lodash';

export default function config() {
  return {
    assetsInclude: ['webp', 'mp4', 'webm', 'woff', 'woff2'],
    webpack: {
      loaders: [
        {
          test: /\.(jpe?g|png|gif)$/,
          use: [
            {
              loader: 'file-loader',
              options: {
                hash: 'sha512',
                digest: 'hex',
                name: '[name]-[hash].[ext]'
              }
            },
            { loader: 'image-webpack-loader' }
          ]
        }
      ],
      plugins: [
        new LodashModuleReplacementPlugin(),
        new batfish.rspack.DefinePlugin({
          DEFINED: '"yes"'
        })
      ]
    },
    babel: {
      plugins: [babelPluginLodash]
    }
  };
}
