import { createRequire } from 'node:module';
import rethrowPostcssError from '../../shared/errors/rethrow-postcss-error';

const require = createRequire(import.meta.url);

let csssoModulePromise: Promise<any> | undefined;

function loadPostcssCsso(): Promise<any> {
  if (!csssoModulePromise) {
    csssoModulePromise = Promise.resolve().then(() => {
      const module = require('postcss-csso');
      return module.default || module;
    });
  }
  return csssoModulePromise;
}

/**
 * Minify CSS with the native Lightning CSS minifier. If the platform binary
 * cannot be loaded, fall back to the previous PostCSS CSSO pipeline so builds
 * keep working on platforms without a prebuilt Lightning CSS binary.
 */
export async function minifyCss(
  css: string,
  filename: string
): Promise<string> {
  try {
    const lightningCss = await import('lightningcss');
    const result = lightningCss.transform({
      filename,
      code: Buffer.from(css),
      minify: true
    });
    return Buffer.from(result.code).toString('utf8');
  } catch {
    return minifyCssWithCsso(css, filename);
  }
}

async function minifyCssWithCsso(
  css: string,
  filename: string
): Promise<string> {
  const postcssModule = require('postcss');
  const postcss = postcssModule.default || postcssModule;
  const postcssCsso = await loadPostcssCsso();
  try {
    const result = await postcss([postcssCsso()]).process(css, {
      from: filename,
      to: filename
    });
    return result.css;
  } catch (error) {
    rethrowPostcssError(error);
    throw error;
  }
}
