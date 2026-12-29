'use strict';

import stripAnsi from 'strip-ansi';
import createProgressReporter from '../packages/core/src/shared/progress';

function createStream(options: { isTTY?: boolean; columns?: number } = {}) {
  const chunks: string[] = [];
  const stream = {
    isTTY: options.isTTY === undefined ? true : options.isTTY,
    columns: options.columns || 80,
    write(chunk: string) {
      chunks.push(chunk);
      return true;
    }
  };
  return { stream: stream as unknown as NodeJS.WriteStream, chunks };
}

describe('createProgressReporter', () => {
  test('renders updates, prints logs above the bar, and clears on done', () => {
    const { stream, chunks } = createStream();
    const reporter = createProgressReporter({
      stream,
      enabled: true,
      intervalMs: 0
    });
    reporter.update({ percent: 25, label: 'Bundling assets ...' });
    reporter.log(() => {
      stream.write('notification\n');
    });
    reporter.update({ percent: 100, label: 'Build complete', done: true });
    const output = chunks.join('');
    expect(output).toContain(' 25%');
    expect(output).toContain('Bundling assets ...');
    expect(output).toContain('\r\x1b[2Knotification\n');
    expect(chunks[chunks.length - 1]).toBe('\r\x1b[2K');
  });

  test('truncates long labels so the bar does not wrap', () => {
    const { stream, chunks } = createStream({ columns: 60 });
    const reporter = createProgressReporter({
      stream,
      enabled: true,
      intervalMs: 0
    });
    reporter.update({ percent: 50, label: 'x'.repeat(200) });
    const visible = stripAnsi(chunks.join('').replace('\r\x1b[2K', ''));
    expect(visible.length).toBeLessThanOrEqual(59);
    expect(visible).toContain('…');
    reporter.stop();
  });

  test('does nothing when disabled and passes logs through', () => {
    const { stream, chunks } = createStream({ isTTY: false });
    const reporter = createProgressReporter({ stream, enabled: true });
    reporter.update({ percent: 50, label: 'Building ...' });
    reporter.log(() => {
      stream.write('plain log\n');
    });
    reporter.stop();
    reporter.update({ percent: 75, label: 'Ignored ...' });
    expect(chunks.join('')).toBe('plain log\n');
  });

  test('ignores updates after being stopped', () => {
    const { stream, chunks } = createStream();
    const reporter = createProgressReporter({
      stream,
      enabled: true,
      intervalMs: 0
    });
    reporter.update({ percent: 10, label: 'Starting ...' });
    reporter.stop();
    reporter.update({ percent: 20, label: 'Should not render ...' });
    reporter.log(() => {
      stream.write('after\n');
    });
    const output = chunks.join('');
    expect(output).not.toContain('Should not render');
    expect(output.endsWith('after\n')).toBe(true);
  });
});
