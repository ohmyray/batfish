import path from 'node:path';
import stripAnsi from 'strip-ansi';
import serverInitMessage from '../../../packages/core/src/server/server-init-message';

describe('server init message', () => {
  const config = {
    base: '/docs',
    outDir: path.join(process.cwd(), 'dist')
  } as any;

  test('describes the development server', () => {
    const message = stripAnsi(serverInitMessage(config, 8080));
    expect(message).toContain('Development server ready.');
    expect(message).toContain('http://localhost:8080/docs/');
    expect(message).toContain('Compiled files are in dist');
  });

  test('describes the static preview server', () => {
    const message = stripAnsi(serverInitMessage(config, 8080, 'static'));
    expect(message).toContain('Static preview server ready.');
    expect(message).not.toContain('Development server ready.');
    expect(message).toContain('http://localhost:8080/docs/');
    expect(message).toContain('Serving built files from dist');
  });

  test('uses the configured development host without showing an external URL for a specific host', () => {
    const message = stripAnsi(
      serverInitMessage({ ...config, host: '192.168.1.20' }, 8080)
    );
    expect(message).toContain('http://192.168.1.20:8080/docs/');
    expect(message).not.toContain('http://localhost:8080/docs/');
    expect(message).not.toContain('Available externally at');
  });

  test('shows localhost and external URLs for wildcard development hosts', () => {
    const message = stripAnsi(
      serverInitMessage({ ...config, host: '0.0.0.0' }, 8080)
    );
    expect(message).toContain('http://localhost:8080/docs/');
  });

  test('formats IPv6 hosts as bracketed URLs', () => {
    const loopback = stripAnsi(
      serverInitMessage({ ...config, host: '::1' }, 8080)
    );
    expect(loopback).toContain('http://[::1]:8080/docs/');
    expect(loopback).not.toContain('Available externally at');
  });
});
