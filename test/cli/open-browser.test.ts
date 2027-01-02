import {
  openBrowser,
  resolveOpenBrowserCommand,
  resolveOpenUrl
} from '../../packages/cli/src/open-browser';

describe('open browser helper', () => {
  test('resolves optional open paths against the site base path', () => {
    expect(resolveOpenUrl('http://localhost:8080/docs/')).toBe(
      'http://localhost:8080/docs/'
    );
    expect(resolveOpenUrl('http://localhost:8080/docs/', '')).toBe(
      'http://localhost:8080/docs/'
    );
    expect(resolveOpenUrl('http://localhost:8080/docs/', '/about/')).toBe(
      'http://localhost:8080/docs/about/'
    );
    expect(resolveOpenUrl('http://localhost:8080/docs/', 'guide/start')).toBe(
      'http://localhost:8080/docs/guide/start'
    );
    expect(resolveOpenUrl('http://localhost:8080/', '/about/')).toBe(
      'http://localhost:8080/about/'
    );
  });

  test('resolves platform browser commands', () => {
    expect(
      resolveOpenBrowserCommand('http://localhost:8080/docs/', 'darwin', {})
    ).toMatchObject({
      command: 'open',
      args: ['http://localhost:8080/docs/']
    });
    expect(
      resolveOpenBrowserCommand('http://localhost:8080/', 'linux', {})
    ).toMatchObject({
      command: 'xdg-open',
      args: ['http://localhost:8080/']
    });
    const windows = resolveOpenBrowserCommand(
      'http://localhost:8080/',
      'win32',
      { SystemRoot: 'C:\\Windows' }
    );
    expect(windows?.command).toBe(
      'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe'
    );
    expect(windows?.env?.BATFISH_OPEN_BROWSER_URL).toBe(
      'http://localhost:8080/'
    );
    expect(windows?.args.join(' ')).toContain(
      'Start-Process -FilePath $env:BATFISH_OPEN_BROWSER_URL'
    );
  });

  test('supports a BROWSER override', () => {
    const command = resolveOpenBrowserCommand(
      'http://localhost:8080/',
      'linux',
      { BROWSER: '/usr/local/bin/my-browser' }
    );
    expect(command).toMatchObject({
      command: '/usr/local/bin/my-browser',
      args: ['http://localhost:8080/']
    });
    const batch = resolveOpenBrowserCommand('http://localhost:8080/', 'win32', {
      BROWSER: 'C:\\tools\\browser.cmd',
      ComSpec: 'C:\\Windows\\cmd.exe'
    });
    expect(batch?.command).toBe('C:\\Windows\\cmd.exe');
    expect(batch?.env?.BATFISH_OPEN_BROWSER_COMMAND).toBe(
      'C:\\tools\\browser.cmd'
    );
    expect(batch?.windowsVerbatimArguments).toBe(true);
  });

  test('spawns detached without blocking or throwing on errors', () => {
    const once = vi.fn();
    const unref = vi.fn();
    const spawn = vi.fn(() => ({ once, unref }));
    expect(
      openBrowser('http://localhost:8080/', {
        platform: 'linux',
        env: {},
        spawn: spawn as any
      })
    ).toBe(true);
    expect(spawn).toHaveBeenCalledWith(
      'xdg-open',
      ['http://localhost:8080/'],
      expect.objectContaining({ detached: true, stdio: 'ignore' })
    );
    expect(once).toHaveBeenCalledWith('error', expect.any(Function));
    expect(unref).toHaveBeenCalled();

    expect(
      openBrowser('http://localhost:8080/', {
        platform: 'linux',
        env: {},
        spawn: (() => {
          throw new Error('spawn failed');
        }) as any
      })
    ).toBe(false);
    expect(openBrowser('', { platform: 'linux', env: {} })).toBe(false);
  });
});
