import path from 'node:path';
import {
  createBatfishApp,
  PerformancePlugin
} from '../../../packages/core/src/cordis/index';

describe('PerformancePlugin', () => {
  function createApp(verbose = false) {
    return createBatfishApp({
      projectDirectory: process.cwd(),
      rawConfig: {
        pagesDirectory: path.join(process.cwd(), 'test/core/cordis'),
        verbose
      },
      validationOptions: { prepareTemporaryDirectory: false }
    });
  }

  test('records stage timings, statuses, metadata, and slowest-stage analysis', async () => {
    const app = createApp();
    await app.ready;
    expect(app.ctx.batfishPerformance).toBeInstanceOf(PerformancePlugin);
    const performance = app.ctx.batfishPerformance;
    performance.beginBuild({ incremental: true, production: true });
    await performance.measureStage('fast-stage', () => Promise.resolve('ok'));
    const handle = performance.startStage('cached-stage');
    handle.end('cached', { restored: true });
    performance.recordStage({
      name: 'slow-stage',
      durationMs: 25,
      status: 'completed',
      metadata: { pages: 4 }
    });

    const report = performance.getReport();
    expect(report.completed).toBe(false);
    expect(report.context).toEqual({ incremental: true, production: true });
    expect(report.stages.map((stage) => stage.name)).toEqual([
      'fast-stage',
      'cached-stage',
      'slow-stage'
    ]);
    expect(report.stages[1]).toEqual({
      name: 'cached-stage',
      durationMs: expect.any(Number),
      status: 'cached',
      metadata: { restored: true }
    });
    expect(report.stages[2]).toEqual({
      name: 'slow-stage',
      durationMs: 25,
      status: 'completed',
      metadata: { pages: 4 }
    });
    expect(report.slowestStage?.name).toBe('slow-stage');
    expect(report.totalStageDurationMs).toBeGreaterThanOrEqual(25);
    expect(performance.formatReport(report)).toContain(
      'slowest slow-stage (25ms)'
    );
    expect(performance.formatReport(report)).toContain('incremental=true');
    await app.dispose();
  });

  test('records a failed stage and rethrows when a measured task fails', async () => {
    const app = createApp();
    await app.ready;
    const performance = app.ctx.batfishPerformance;
    performance.beginBuild({ incremental: false, production: false });

    await expect(
      performance.measureStage('broken-stage', () => {
        throw new Error('boom');
      })
    ).rejects.toThrow('boom');

    const report = performance.getReport();
    expect(report.stages).toHaveLength(1);
    expect(report.stages[0]).toEqual(
      expect.objectContaining({
        name: 'broken-stage',
        status: 'failed'
      })
    );
    await app.dispose();
  });

  test('finishBuild finalizes the report, emits batfish/perf/report, and is idempotent', async () => {
    const app = createApp();
    await app.ready;
    const performance = app.ctx.batfishPerformance;
    const reports: any[] = [];
    app.ctx.batfishEvents.on('batfish/perf/report', (report) => {
      reports.push(report);
    });
    performance.beginBuild({ incremental: true, production: true });
    performance.recordStage({ name: 'css-compile', durationMs: 12 });

    const report = await performance.finishBuild();
    expect(report.completed).toBe(true);
    expect(report.finishedAt).toEqual(expect.any(Number));
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({
      completed: true,
      stages: [expect.objectContaining({ name: 'css-compile' })]
    });
    expect(await performance.finishBuild()).toBe(report);
    expect(reports).toHaveLength(1);
    await app.dispose();
  });

  test('verbose builds notify the formatted performance summary', async () => {
    const app = createApp(true);
    await app.ready;
    const notifySpy = vi.spyOn(app.ctx.batfishReporter, 'notify');
    app.ctx.batfishPerformance.beginBuild({
      incremental: false,
      production: true
    });
    app.ctx.batfishPerformance.recordStage({
      name: 'render-html',
      durationMs: 8
    });

    await app.ctx.batfishPerformance.finishBuild();
    expect(notifySpy).toHaveBeenCalledWith(
      expect.stringContaining('Performance report:')
    );
    expect(notifySpy).toHaveBeenCalledWith(
      expect.stringContaining('render-html=8ms')
    );
    await app.dispose();
  });
});
