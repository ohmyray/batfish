import parseCli from '../../packages/cli/src/cli-parser';

describe('parseCli', () => {
  test('parses commands, aliases, and typed flags', () => {
    const cli = parseCli([
      'start',
      '-p',
      '9000',
      '-i',
      'about/**',
      '-b',
      'false',
      '--production',
      '-V'
    ]);
    expect(cli.input).toEqual(['start']);
    expect(cli.flags).toEqual({
      verbose: true,
      stats: false,
      debug: false,
      port: 9000,
      include: 'about/**',
      browsers: 'false',
      production: true
    });
  });

  test('supports long equals syntax and string arrays-like values', () => {
    expect(parseCli(['start', '--port=9000', '--include=a,b'])).toEqual({
      input: ['start'],
      flags: {
        verbose: false,
        stats: false,
        debug: false,
        port: 9000,
        include: 'a,b'
      }
    });
  });

  test('supports grouped booleans and attached short values', () => {
    expect(parseCli(['build', '-Vds', '-p8080'])).toEqual({
      input: ['build'],
      flags: {
        verbose: true,
        stats: true,
        debug: true,
        port: 8080
      }
    });
    expect(parseCli(['start', '-p', '-5', '-bChrome >= 60'])).toEqual({
      input: ['start'],
      flags: {
        verbose: false,
        stats: false,
        debug: false,
        port: -5,
        browsers: 'Chrome >= 60'
      }
    });
  });

  test('handles --no-clear and unknown flags like the previous parser', () => {
    expect(
      parseCli(['build', '--no-clear', '--no-foo-bar', '--stats', '-d']).flags
    ).toEqual({
      verbose: false,
      stats: true,
      debug: true,
      clear: false,
      fooBar: false
    });
    expect(parseCli(['build', '--unknown', 'value']).flags.unknown).toBe(
      'value'
    );
    expect(parseCli(['build', '--unknown=value']).flags.unknown).toBe('value');
    expect(parseCli(['build', '--stats', 'false']).flags.stats).toBe(false);
  });

  test('treats arguments after -- as positional input', () => {
    expect(parseCli(['build', '--', '--stats'])).toEqual({
      input: ['build', '--stats'],
      flags: { verbose: false, stats: false, debug: false }
    });
  });

  test('parses optional --host values', () => {
    expect(parseCli(['start', '--host', '127.0.0.1']).flags.host).toBe(
      '127.0.0.1'
    );
    expect(parseCli(['start', '--host=0.0.0.0']).flags.host).toBe('0.0.0.0');
    expect(parseCli(['start', '--host']).flags.host).toBe('');
  });

  test('parses optional --open paths', () => {
    expect(parseCli(['start', '--open']).flags.open).toBe('');
    expect(parseCli(['start', '--open', '/about/']).flags.open).toBe('/about/');
    expect(parseCli(['start', '--open=/guide/']).flags.open).toBe('/guide/');
    expect(parseCli(['start', '--no-open']).flags.open).toBe(false);
  });

  test('parses strictPort flags in camelCase and kebab-case', () => {
    expect(parseCli(['start', '--strictPort']).flags.strictPort).toBe(true);
    expect(parseCli(['start', '--strict-port']).flags.strictPort).toBe(true);
    expect(parseCli(['start', '--strict-port=false']).flags.strictPort).toBe(
      false
    );
    expect(parseCli(['start', '--no-strict-port']).flags.strictPort).toBe(
      false
    );
    expect(
      parseCli(['start', '--strictPort', '--port', '9000']).flags
    ).toMatchObject({ strictPort: true, port: 9000 });
  });

  test('handles missing and invalid values', () => {
    expect(parseCli(['build', '--config']).flags.config).toBe('');
    expect(Number.isNaN(parseCli(['build', '--port', 'abc']).flags.port)).toBe(
      true
    );
    expect(Number.isNaN(parseCli(['build', '--port']).flags.port)).toBe(true);
  });
});
