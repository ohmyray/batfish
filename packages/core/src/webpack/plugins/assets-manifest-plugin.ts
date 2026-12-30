import fs from 'fs';
import path from 'path';
import BatfishRspackBridge from '../../cordis/services/rspack';

interface AssetsManifestPluginOptions {
  path: string;
  filename?: string;
  processOutput?: (value: Record<string, any>) => string;
}

const DEFAULT_FILENAME = 'assets.json';

function getAssetKind(filename: string): string {
  const match = filename.match(/\.([0-9a-z]+)(?=[?#])|(\.)(?:[\w]+)$/i);
  return match ? match[0].slice(1).toLowerCase() : '';
}

function isIgnoredAsset(filename: string): boolean {
  return (
    /\.map(?:\?.*)?$/i.test(filename) ||
    /\.hot-update\.(?:js|json)(?:\?.*)?$/i.test(filename)
  );
}

function addAsset(
  typeMap: Record<string, string | string[]>,
  filename: string,
  publicPath: string
) {
  const kind = getAssetKind(filename);
  const prefix =
    publicPath && !publicPath.endsWith('/') ? `${publicPath}/` : publicPath;
  const value = `${prefix}${filename}`;
  const existing = typeMap[kind];
  if (existing === undefined) {
    typeMap[kind] = value;
  } else if (Array.isArray(existing)) {
    existing.push(value);
  } else {
    typeMap[kind] = [existing, value];
  }
}

function buildManifest(stats: any): Record<string, any> {
  const publicPath: string = stats.publicPath || '';
  const seenAssets = new Set<string>();
  const manifest: Record<string, any> = {};
  const assetsByChunkName = stats.assetsByChunkName || {};

  for (const [chunkName, chunkAssets] of Object.entries(assetsByChunkName)) {
    const assets = Array.isArray(chunkAssets) ? chunkAssets : [chunkAssets];
    const typeMap: Record<string, string | string[]> = {};
    for (const asset of assets) {
      const filename =
        typeof asset === 'string' ? asset : asset && (asset as any).name;
      if (!filename || seenAssets.has(filename) || isIgnoredAsset(filename)) {
        continue;
      }
      addAsset(typeMap, filename, publicPath);
      seenAssets.add(filename);
    }
    if (Object.keys(typeMap).length > 0) {
      manifest[chunkName] = typeMap;
    }
  }

  const unnamedAssets: Record<string, string | string[]> = {};
  for (const asset of stats.assets || []) {
    const filename =
      typeof asset === 'string' ? asset : asset && (asset as any).name;
    if (!filename || seenAssets.has(filename) || isIgnoredAsset(filename)) {
      continue;
    }
    addAsset(unnamedAssets, filename, publicPath);
    seenAssets.add(filename);
  }
  if (Object.keys(unnamedAssets).length > 0) {
    manifest[''] = unnamedAssets;
  }

  return manifest;
}

// Lightweight replacement for assets-webpack-plugin. It writes the same
// chunk-to-asset manifest without loading lodash and the plugin's helper stack
// on every client build.
export default class AssetsManifestPlugin {
  private options: AssetsManifestPluginOptions;

  constructor(options: AssetsManifestPluginOptions) {
    this.options = options;
  }

  apply(compiler: any) {
    BatfishRspackBridge.tapCompilerHook(compiler, 'afterEmit', {
      name: 'BatfishAssetsManifestPlugin',
      type: 'tapAsync',
      fn: (compilation: any, callback: (error?: Error | null) => void) => {
        let manifest: Record<string, any>;
        let serialized: string;
        try {
          const stats = compilation.getStats().toJson({
            hash: true,
            publicPath: true,
            assets: true,
            chunks: false,
            modules: false,
            source: false,
            errorDetails: false,
            timings: false
          });
          manifest = buildManifest(stats);
          serialized = this.options.processOutput
            ? this.options.processOutput(manifest)
            : JSON.stringify(manifest);
        } catch (error) {
          callback(error as Error);
          return;
        }

        const outputPath = path.resolve(
          this.options.path,
          this.options.filename || DEFAULT_FILENAME
        );
        fs.promises
          .mkdir(path.dirname(outputPath), { recursive: true })
          .then(() => fs.promises.writeFile(outputPath, serialized))
          .then(() => callback())
          .catch((error) => callback(error));
      }
    });
  }
}
