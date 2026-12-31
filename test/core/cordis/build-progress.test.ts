import { createBuildProgressTracker } from '../../../packages/core/src/cordis/helpers/build-progress';

describe('createBuildProgressTracker', () => {
  test('computes conditional weights and clamps progress below 100 until done', () => {
    const updates: any[] = [];
    const progress = createBuildProgressTracker({
      stylesheetsIsEmpty: true,
      shouldInlineCss: false,
      shouldGenerateSitemap: true,
      emitProgress: (update) => updates.push(update),
      emitNotification: () => {}
    });

    expect(progress.weights.css).toBe(0);
    expect(progress.weights.inlineCss).toBe(0);
    expect(progress.weights.sitemap).toBe(5);
    expect(progress.totalWeight).toBe(80);

    progress.complete(progress.weights.prepare, 'Preparing');
    progress.complete(progress.weights.html, 'Writing static HTML');
    expect(updates).toEqual([
      { percent: 4, label: 'Preparing', done: false },
      { percent: 25, label: 'Writing static HTML', done: false }
    ]);

    progress.complete(progress.totalWeight, 'Never exceeds');
    expect(updates[2].percent).toBe(99);

    progress.finish('All done');
    expect(updates[3]).toEqual({ percent: 100, label: 'All done', done: true });
  });

  test('reports total and percentage task progress', () => {
    const updates: any[] = [];
    const progress = createBuildProgressTracker({
      stylesheetsIsEmpty: false,
      shouldInlineCss: true,
      shouldGenerateSitemap: false,
      emitProgress: (update) => updates.push(update),
      emitNotification: () => {}
    });

    expect(progress.weights.css).toBe(12);
    expect(progress.weights.inlineCss).toBe(8);
    expect(progress.weights.sitemap).toBe(0);
    expect(progress.totalWeight).toBe(95);
  });

  test('logTask emits start/finish notifications and returns the task result', async () => {
    const notifications: string[] = [];
    const progress = createBuildProgressTracker({
      stylesheetsIsEmpty: false,
      shouldInlineCss: false,
      shouldGenerateSitemap: false,
      emitProgress: () => {},
      emitNotification: (message) => notifications.push(message)
    });

    const result = await progress.logTask('copying files', async () => 42);
    expect(result).toBe(42);
    expect(notifications[0]).toBe('Copying files ...');
    expect(notifications[1]).toMatch(/^Finished copying files in /);
  });
});
