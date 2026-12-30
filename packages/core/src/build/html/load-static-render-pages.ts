import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Load the compiled static render bundle as ESM. Query-string cache busting
// replaces the old CommonJS require.cache deletion so repeated builds in the
// same process pick up a freshly compiled bundle.
export default function loadStaticRenderPages(
  assetsDirectory: string
): Promise<any> {
  const mjsPath = path.join(assetsDirectory, 'static-render-pages.mjs');
  const jsPath = path.join(assetsDirectory, 'static-render-pages.js');
  const targetPath = fs.existsSync(mjsPath) ? mjsPath : jsPath;
  const moduleUrl = pathToFileURL(targetPath);
  moduleUrl.searchParams.set(
    'cacheBust',
    `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
  return import(moduleUrl.href).then((module: any) => module.default || module);
}
