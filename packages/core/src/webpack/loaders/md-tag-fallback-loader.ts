import { createRequire } from 'node:module';

import loaderUtils from 'loader-utils';

const require = createRequire(import.meta.url);

const MD_MODULE = '@israyyo/batfish/modules/md';

// Files that use Batfish's `md` tagged template need Batfish's Babel macro
// plugin. Other files pass straight through to the SWC loader that follows.
function mdTagFallbackLoader(this: any, source: string) {
  if (!source.includes(MD_MODULE)) {
    return source;
  }
  const callback = this.async();
  const options = loaderUtils.getOptions(this) || {};
  let babel;
  try {
    // Load Babel only for files that actually use the macro.
    babel = require('@babel/core');
  } catch (error) {
    callback(error);
    return;
  }
  try {
    const result = babel.transformSync(source, {
      filename: this.resourcePath,
      presets: options.presets,
      plugins: options.plugins,
      babelrc: false,
      configFile: false,
      compact: true,
      sourceMaps: Boolean(this.sourceMap),
      sourceFileName: this.resourcePath
    });
    callback(null, result.code, result.map || undefined);
  } catch (error) {
    callback(error);
  }
}

export default mdTagFallbackLoader;
