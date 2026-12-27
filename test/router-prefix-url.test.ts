// @ts-nocheck
'use strict';

import { prefixUrl } from '@mapbox/batfish/modules/prefix-url';

vi.mock('@mapbox/batfish/modules/prefix-url', () => {
  const prefixUrl = vi.fn();
  prefixUrl._configure = vi.fn();
  return { prefixUrl };
});

vi.mock('batfish-internal/context', () => {
  return {
    batfishContext: {
      selectedConfig: {
        siteBasePath: 'mockSiteBasePath',
        siteOrigin: 'mockSiteOrigin',
        hijackLinks: true
      }
    }
  };
});

vi.mock('@mapbox/batfish/modules/route-to', () => ({ routeTo: vi.fn() }));
vi.mock('@mapbox/batfish/modules/route-change-listeners', () => ({}));

test('when Router is required, it configures prefixUrl', async () => {
  expect(prefixUrl._configure).toHaveBeenCalledTimes(0);
  await import('../src/webpack/router');
  expect(prefixUrl._configure).toHaveBeenCalledTimes(1);
  expect(prefixUrl._configure).toHaveBeenCalledWith(
    'mockSiteBasePath',
    'mockSiteOrigin'
  );
});
