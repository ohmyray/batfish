/**
 * @vitest-environment jsdom
 */
import { createRouteProgress } from '../../../packages/webpack/src/app/routing/route-progress';

describe('route progress indicator', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  test('does not appear for fast transitions', () => {
    const progress = createRouteProgress(document);
    progress.start();
    vi.advanceTimersByTime(60);
    progress.done();
    vi.advanceTimersByTime(500);
    expect(document.querySelector('.batfish-route-progress')).toBeNull();
    progress.destroy();
  });

  test('shows after the delay and completes after route change', () => {
    const progress = createRouteProgress(document);
    progress.start();
    vi.advanceTimersByTime(110);
    const bar = document.querySelector(
      '.batfish-route-progress'
    ) as HTMLDivElement;
    expect(bar).not.toBeNull();
    expect(bar.classList.contains('is-visible')).toBe(true);
    expect(bar.style.opacity).toBe('1');
    expect(bar.style.transform).toBe('scaleX(0.78)');
    expect(bar.style.position).toBe('fixed');

    progress.done();
    vi.advanceTimersByTime(240);
    expect(bar.style.transform).toBe('scaleX(1)');
    expect(bar.style.opacity).toBe('0');

    vi.advanceTimersByTime(220);
    expect(bar.classList.contains('is-visible')).toBe(false);
    expect(bar.style.transform).toBe('scaleX(0)');
    progress.destroy();
  });

  test('keeps the bar visible long enough for slow responses', () => {
    const progress = createRouteProgress(document);
    progress.start();
    vi.advanceTimersByTime(100);
    const bar = document.querySelector(
      '.batfish-route-progress'
    ) as HTMLDivElement;
    expect(bar.style.opacity).toBe('1');
    vi.advanceTimersByTime(100);
    progress.done();
    vi.advanceTimersByTime(139);
    expect(bar.style.opacity).toBe('1');
    vi.advanceTimersByTime(2);
    expect(bar.style.opacity).toBe('0');
    progress.destroy();
  });

  test('restarts cleanly while already visible and removes on destroy', () => {
    const progress = createRouteProgress(document);
    progress.start();
    vi.advanceTimersByTime(120);
    progress.start();
    vi.advanceTimersByTime(20);
    const bar = document.querySelector(
      '.batfish-route-progress'
    ) as HTMLDivElement;
    expect(bar).not.toBeNull();
    expect(bar.style.opacity).toBe('1');
    expect(bar.style.transform).toBe('scaleX(0.78)');

    progress.destroy();
    expect(document.querySelector('.batfish-route-progress')).toBeNull();
    vi.advanceTimersByTime(1000);
    expect(document.querySelector('.batfish-route-progress')).toBeNull();
  });
});
