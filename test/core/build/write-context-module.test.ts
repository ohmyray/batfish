import { defaults, values } from 'lodash-es';
import pify from 'pify';
import fs from 'fs';
import mkdirp from 'mkdirp';
import tempy from 'tempy';
import writeContextModule from '../../../packages/core/src/build/pages/write-context-module';
import writePageModule from '../../../packages/core/src/build/pages/write-page-module';
import writeDataModules from '../../../packages/core/src/build/pages/write-data-modules';
import getPagesData from '../../../packages/core/src/build/pages/get-pages-data';
import { asMock } from '../../test-util/mock';
const mockwritePageModule = asMock(writePageModule);
const mockwriteDataModules = asMock(writeDataModules);
const mockgetPagesData = asMock(getPagesData);

vi.mock('../../../packages/core/src/build/pages/write-page-module', () => {
  return {
    default: vi.fn((config, pageData) =>
      Promise.resolve(`module/file/path/for${pageData.filePath}`)
    )
  };
});

vi.mock('../../../packages/core/src/build/pages/write-data-modules', () => {
  return { default: vi.fn(() => Promise.resolve()) };
});

vi.mock('../../../packages/core/src/build/pages/get-pages-data', () => {
  return { default: vi.fn() };
});

describe('writeContextModule', () => {
  let tmp: string | undefined;

  const createAndReadContextModule = (batfishConfig: any = {}) => {
    tmp = tempy.directory();
    // defaults keeps the object reference the same so we can use that for
    // tests below.
    defaults(batfishConfig, {
      cacheDir: tmp,
      srcDir: 'fake/pages/directory',
      base: '/fake/site/base/path',
      origin: 'https://www.fake-origin.com',
      router: {
        links: true,
        prefetch: true,
        progress: true,
        scrollRestoration: true
      },
      pages: {}
    });
    return (
      mkdirp(tmp)
        .then(() => writeContextModule(batfishConfig))
        // We cannot import this file because it includes imports
        .then((filePath: string) => pify(fs.readFile)(filePath, 'utf8'))
    );
  };

  afterEach(() => {
    if (tmp) {
      fs.rmSync(tmp as string, { recursive: true, force: true });
      tmp = undefined;
    }
  });

  test('versions only changed page modules for watch rebuilds', async () => {
    const pagesData = {
      '/one/': {
        filePath: '/fake/pages/directory/one.js',
        path: '/one/',
        frontMatter: {}
      },
      '/two/': {
        filePath: '/fake/pages/directory/two.js',
        path: '/two/',
        frontMatter: {}
      }
    };
    mockgetPagesData.mockReturnValue(Promise.resolve(pagesData));
    mockwritePageModule.mockClear();
    tmp = tempy.directory();
    const config: any = {
      cacheDir: tmp,
      srcDir: '/fake/pages/directory',
      base: '/',
      origin: 'https://example.com',
      router: {
        links: true,
        prefetch: true,
        progress: true,
        scrollRestoration: true
      },
      pages: {}
    };
    const cache = new Map<string, string>();
    await writeContextModule(config, {
      pageModuleCache: cache,
      changedPageFiles: ['/fake/pages/directory/one.js']
    });
    expect(mockwritePageModule).toHaveBeenCalledWith(
      config,
      pagesData['/one/'],
      cache,
      expect.any(String)
    );
    expect(mockwritePageModule).toHaveBeenCalledWith(
      config,
      pagesData['/two/'],
      cache
    );
  });

  test('without 404', () => {
    const pagesData = {
      '/one/': {
        filePath: 'fake/pages/directory/one.js',
        path: '/one/',
        frontMatter: {}
      },
      '/two/': {
        filePath: 'fake/pages/directory/two/index.md',
        path: '/two/',
        frontMatter: {
          title: 'Page two',
          isGreat: true
        }
      },
      '/three/four/': {
        filePath: 'fake/pages/directory/three/four/index.js',
        path: '/three/four/',
        frontMatter: {
          title: 'Another page',
          horseNames: ['gerald', 'rose']
        }
      }
    };
    mockgetPagesData.mockReturnValue(Promise.resolve(pagesData));

    const config = {};
    return createAndReadContextModule(config).then((result: any) => {
      expect(result).toMatchSnapshot();
      expect(mockwritePageModule).toHaveBeenCalledTimes(3);
      expect(mockwritePageModule).toHaveBeenCalledWith(config, {
        filePath: 'fake/pages/directory/one.js',
        path: '/one/',
        frontMatter: {}
      });
      expect(mockwritePageModule).toHaveBeenCalledWith(config, {
        filePath: 'fake/pages/directory/two/index.md',
        path: '/two/',
        frontMatter: {
          title: 'Page two',
          isGreat: true
        }
      });
      expect(mockwritePageModule).toHaveBeenCalledWith(config, {
        filePath: 'fake/pages/directory/three/four/index.js',
        path: '/three/four/',
        frontMatter: {
          title: 'Another page',
          horseNames: ['gerald', 'rose']
        }
      });
      expect(mockwriteDataModules).toHaveBeenCalledTimes(1);
      expect(mockwriteDataModules).toHaveBeenCalledWith(config, {
        pages: values(pagesData)
      });
    });
  });

  test('with 404 and some config variation', () => {
    mockgetPagesData.mockReturnValue(
      Promise.resolve({
        '/one/': {
          filePath: 'fake/pages/directory/one.js',
          path: '/one/',
          frontMatter: {}
        },
        '/three/four/': {
          filePath: 'fake/pages/directory/three/four/index.js',
          path: '/three/four/',
          frontMatter: {
            title: 'Another page',
            horseNames: ['gerald', 'rose']
          }
        },
        '/404/': {
          filePath: 'fake/pages/directory/404.js',
          path: '/404/',
          frontMatter: {},
          is404: true
        }
      })
    );

    return createAndReadContextModule({
      base: '/different/base/path',
      origin: '',
      router: {
        links: false,
        prefetch: true,
        progress: true,
        scrollRestoration: true
      }
    }).then((result: any) => {
      expect(result).toMatchSnapshot();
    });
  });

  describe('pages.include, set by --include flag, reduces routes included in config module', () => {
    beforeEach(() => {
      mockgetPagesData.mockReturnValue(
        Promise.resolve({
          '/one/': {
            filePath: 'fake/pages/directory/one.js',
            path: '/one/',
            frontMatter: {}
          },
          '/two/': {
            filePath: 'fake/pages/directory/two.md',
            path: '/two/',
            frontMatter: {}
          },
          '/three/four/': {
            filePath: 'fake/pages/directory/three/four/index.js',
            path: '/three/four/',
            frontMatter: {
              title: 'Another page',
              horseNames: ['gerald', 'rose']
            }
          },
          '/three/four/five/': {
            filePath: 'fake/pages/directory/three/four/five.js',
            path: '/three/four/five/',
            frontMatter: {}
          },
          '/404/': {
            filePath: 'fake/pages/directory/404.js',
            path: '/404/',
            frontMatter: {}
          }
        })
      );
    });

    test('with an allow listed directory', () => {
      return createAndReadContextModule({
        pages: { include: ['/three/**'] }
      }).then((result: any) => {
        expect(result).toMatch('path: "/three/four/"');
        expect(result).toMatch('path: "/three/four/five/"');
        expect(result).not.toMatch('path: "/one/"');
        expect(result).not.toMatch('path: "/two/"');
        expect(result).not.toMatch('path: "/404/"');
      });
    });

    test('with an allow listed file', () => {
      return createAndReadContextModule({
        pages: { include: ['/two/'] }
      }).then((result: any) => {
        expect(result).toMatch('path: "/two/"');
        expect(result).not.toMatch('path: "/three/four/"');
        expect(result).not.toMatch('path: "/three/four/five/"');
        expect(result).not.toMatch('path: "/one/"');
        expect(result).not.toMatch('path: "/404/"');
      });
    });
  });
});
