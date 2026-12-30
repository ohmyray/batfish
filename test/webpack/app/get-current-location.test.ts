import { getCurrentLocation } from '../../../packages/webpack/src/app/routing/get-current-location';
import * as getWindowModule from '../../../packages/webpack/src/app/routing/get-window';

describe('getCurrentLocation', () => {
  let mockWindow: { location: Record<string, unknown> };
  beforeEach(() => {
    mockWindow = {
      location: {
        pathname: '/foo/',
        hash: '',
        search: ''
      }
    };
    vi.spyOn(getWindowModule, 'getWindow').mockReturnValue(
      mockWindow as unknown as Window & typeof globalThis
    );
  });

  afterEach(() => {
    vi.mocked(getWindowModule.getWindow).mockRestore();
  });

  test('returns the pathname', () => {
    expect(getCurrentLocation()).toEqual({
      pathname: '/foo/',
      hash: '',
      search: ''
    });
  });

  test('returns all the things', () => {
    mockWindow.location = {
      pathname: '/bar/',
      hash: '#pig',
      search: '?horse=apocalypse',
      extra: 8
    };
    expect(getCurrentLocation()).toEqual({
      pathname: '/bar/',
      hash: '#pig',
      search: '?horse=apocalypse'
    });
  });

  test('adds a trailing slash to the pathname', () => {
    mockWindow.location.pathname = '/foo/bar/baz';
    expect(getCurrentLocation()).toEqual({
      pathname: '/foo/bar/baz/',
      hash: '',
      search: ''
    });
  });
});
