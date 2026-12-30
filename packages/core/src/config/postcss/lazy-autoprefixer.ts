import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

// Loading autoprefixer pulls in browserslist and caniuse-lite data, which
// costs tens of milliseconds at startup. Keep the same plugin shape so it can
// be passed to PostCSS and inspected normally, but only load Autoprefixer when
// PostCSS actually prepares to run it.
function createLazyAutoprefixerPlugin(overrideBrowserslist: string | string[]) {
  let plugin: any;
  const loadPlugin = () => {
    if (!plugin) {
      const autoprefixerModule = require('autoprefixer');
      const autoprefixer = autoprefixerModule.default || autoprefixerModule;
      plugin = autoprefixer({ overrideBrowserslist });
    }
    return plugin;
  };

  return {
    browsers: overrideBrowserslist,
    info(options?: any) {
      return loadPlugin().info(options);
    },
    options: { overrideBrowserslist },
    postcssPlugin: 'autoprefixer',
    prepare(result: any) {
      return loadPlugin().prepare(result);
    }
  };
}

export default createLazyAutoprefixerPlugin;
