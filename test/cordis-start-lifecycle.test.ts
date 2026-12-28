// @ts-nocheck
'use strict';

import { createBatfishApp } from '../src/node/cordis';
import compileStylesheets from '../src/node/compile-stylesheets';
import watchCss from '../src/node/watch-css';
import watchWebpack from '../src/node/watch-webpack';
import maybeClearOutputDirectory from '../src/node/maybe-clear-output-directory';
import validateConfig from '../src/node/validate-config';
import devServer from '../src/node/dev-server';
import nonPageFiles from '../src/node/non-page-files';

const stops = {
  css: vi.fn(),
  webpack: vi.fn(),
  assets: vi.fn(),
  devServer: vi.fn()
};

vi.mock('../src/node/get-port', () => ({
  default: {
    getPort: vi.fn(() => Promise.resolve(6666)),
    portInUsageMessages: vi.fn(() => Promise.resolve([]))
  }
}));

vi.mock('../src/node/compile-stylesheets', () => ({
  default: vi.fn(() => Promise.resolve('mock-stylesheet.css'))
}));

vi.mock('../src/node/watch-css', () => ({
  default: vi.fn(() => stops.css)
}));

vi.mock('../src/node/watch-webpack', () => ({
  default: vi.fn(() => stops.webpack)
}));

vi.mock('../src/node/dev-server', () => ({
  default: vi.fn(() =>
    Promise.resolve({
      exit: stops.devServer
    })
  )
}));

vi.mock('../src/node/non-page-files', () => ({
  default: {
    watch: vi.fn(() => stops.assets),
    copy: vi.fn(() => Promise.resolve())
  }
}));

vi.mock('../src/node/maybe-clear-output-directory', () => ({
  default: vi.fn(() => Promise.resolve())
}));

vi.mock('../src/node/validate-config', () => {
  const fn = vi.fn(() => fn.mockValidatedConfig);
  fn.mockValidatedConfig = {
    port: 6666,
    publicAssetsPath: 'assets',
    outputDirectory: '/mock/output',
    pagesDirectory: '/mock/pages',
    stylesheets: [],
    verbose: false
  };
  return { default: fn };
});

describe('Cordis start lifecycle', () => {
  beforeEach(() => {
    Object.values(stops).forEach((stop) => stop.mockClear());
  });

  test('disposes dev server and all watchers when the context is disposed', async () => {
    const app = createBatfishApp({
      command: 'start',
      rawConfig: {},
      projectDirectory: '/mock/project'
    });
    await app.ready;

    expect(maybeClearOutputDirectory).toHaveBeenCalledTimes(1);
    expect(compileStylesheets).toHaveBeenCalledTimes(1);
    expect(devServer).toHaveBeenCalledWith(
      validateConfig.mockValidatedConfig,
      6666
    );
    expect(nonPageFiles.copy).toHaveBeenCalledTimes(1);
    expect(watchCss).toHaveBeenCalledTimes(1);
    expect(nonPageFiles.watch).toHaveBeenCalledTimes(1);
    expect(watchWebpack).toHaveBeenCalledTimes(1);

    await app.dispose();

    expect(stops.devServer).toHaveBeenCalledTimes(1);
    expect(stops.css).toHaveBeenCalledTimes(1);
    expect(stops.assets).toHaveBeenCalledTimes(1);
    expect(stops.webpack).toHaveBeenCalledTimes(1);
    expect(app.ctx.get('batfishWatcher')).toBeUndefined();
    expect(app.ctx.get('batfishServer')).toBeUndefined();
  });
});
