import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';

vi.mock('@israyyo/batfish/modules/prefix-url', () => {
  const prefixUrl = vi.fn() as ReturnType<typeof vi.fn> & {
    _configure: ReturnType<typeof vi.fn>;
  };
  prefixUrl._configure = vi.fn();
  return { prefixUrl };
});

vi.mock('batfish-internal/context', () => {
  return {
    batfishContext: {
      selectedConfig: {
        base: 'mockSiteBasePath',
        origin: 'mockSiteOrigin',
        router: {
          links: true,
          prefetch: true,
          progress: true,
          scrollRestoration: true
        }
      }
    }
  };
});

vi.mock('@israyyo/batfish/modules/route-to', () => ({ routeTo: vi.fn() }));
vi.mock('@israyyo/batfish/modules/route-change-listeners', () => ({}));

test('when Router is required, it configures prefixUrl', async () => {
  const configure = (
    prefixUrl as unknown as { _configure: ReturnType<typeof vi.fn> }
  )._configure;
  expect(configure).toHaveBeenCalledTimes(0);
  await import('../../../packages/webpack/src/app/routing/router');
  expect(configure).toHaveBeenCalledTimes(1);
  expect(configure).toHaveBeenCalledWith('mockSiteBasePath', 'mockSiteOrigin');
});
