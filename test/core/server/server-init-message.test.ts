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
});
