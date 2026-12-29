'use strict';

import fs from 'fs';
import os from 'os';
import path from 'path';
import AssetsManifestPlugin from '../packages/core/src/webpack/assets-manifest-plugin';

function runPlugin(
  plugin: AssetsManifestPlugin,
  compilation: any
): Promise<void> {
  let afterEmit: any;
  plugin.apply({
    hooks: {
      afterEmit: {
        tapAsync: (_name: string, handler: any) => {
          afterEmit = handler;
        }
      }
    }
  });
  return new Promise((resolve, reject) => {
    afterEmit(compilation, (error?: Error | null) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

describe('AssetsManifestPlugin', () => {
  let outputDirectory: string;

  beforeEach(() => {
    outputDirectory = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-assets-manifest-')
    );
  });

  afterEach(() => {
    fs.rmSync(outputDirectory, { recursive: true, force: true });
  });

  test('writes chunk assets, extra file types, and skips source maps', async () => {
    const plugin = new AssetsManifestPlugin({
      path: outputDirectory,
      filename: 'assets.json',
      processOutput: (manifest) => JSON.stringify(manifest, null, 2)
    });
    const compilation = {
      getStats: () => ({
        toJson: () => ({
          publicPath: '/assets/',
          assetsByChunkName: {
            manifest: 'manifest-1.js',
            vendor: 'vendor-1.js',
            app: ['app-1.js', 'app-1.js.map'],
            page: ['page-1.js', 'page-1.css']
          },
          assets: [
            { name: 'manifest-1.js' },
            { name: 'vendor-1.js' },
            { name: 'font-1.woff2' },
            { name: 'page-1.js.map' }
          ]
        })
      })
    };

    await runPlugin(plugin, compilation);

    const raw = fs.readFileSync(
      path.join(outputDirectory, 'assets.json'),
      'utf8'
    );
    expect(JSON.parse(raw)).toEqual({
      manifest: { js: '/assets/manifest-1.js' },
      vendor: { js: '/assets/vendor-1.js' },
      app: { js: '/assets/app-1.js' },
      page: {
        js: '/assets/page-1.js',
        css: '/assets/page-1.css'
      },
      '': { woff2: '/assets/font-1.woff2' }
    });
  });

  test('surfaces serialization failures through the hook callback', async () => {
    const plugin = new AssetsManifestPlugin({
      path: outputDirectory,
      filename: 'assets.json',
      processOutput: () => {
        throw new Error('cannot serialize');
      }
    });
    const compilation = {
      getStats: () => ({
        toJson: () => ({
          publicPath: '/assets/',
          assetsByChunkName: { app: 'app.js' },
          assets: []
        })
      })
    };
    await expect(runPlugin(plugin, compilation)).rejects.toThrow(
      'cannot serialize'
    );
  });
});
