'use strict';

class DefinePlugin {
  constructor(definitions) {
    this.definitions = definitions;
  }
}

class LimitChunkCountPlugin {
  constructor(options) {
    this.options = options;
  }
}

class NormalModuleReplacementPlugin {
  constructor(resourceRegExp, newResource) {
    this.resourceRegExp = resourceRegExp;
    this.newResource = newResource;
  }
}

function rspack() {
  throw new Error('Rspack compiler is unavailable in Jest tests');
}

rspack.DefinePlugin = DefinePlugin;
rspack.optimize = { LimitChunkCountPlugin };
rspack.NormalModuleReplacementPlugin = NormalModuleReplacementPlugin;

module.exports = { rspack };
