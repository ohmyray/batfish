import path from 'node:path';
import {
  createBatfishApp,
  BatfishEventBus
} from '../../../packages/core/src/cordis/index';

describe('BatfishEventBus (batfishEvents)', () => {
  test('awaits async listeners and removes them through the disposer', async () => {
    const app = createBatfishApp({
      projectDirectory: process.cwd(),
      rawConfig: {
        pagesDirectory: path.join(process.cwd(), 'test/core/cordis')
      },
      validationOptions: { prepareTemporaryDirectory: false }
    });
    await app.ready;
    expect(app.ctx.batfishEvents).toBeInstanceOf(BatfishEventBus);

    const order: string[] = [];
    const dispose = app.ctx.batfishEvents.on(
      'batfish/test/broadcast',
      async (value: number) => {
        await Promise.resolve();
        order.push(`first:${value}`);
      }
    );
    app.ctx.batfishEvents.on('batfish/test/broadcast', (value: number) => {
      order.push(`second:${value}`);
    });

    await app.ctx.batfishEvents.emit('batfish/test/broadcast', 7);
    expect(order).toContain('first:7');
    expect(order).toContain('second:7');

    dispose();
    dispose();
    order.length = 0;
    await app.ctx.batfishEvents.emit('batfish/test/broadcast', 8);
    expect(order).toEqual(['second:8']);
    await app.dispose();
  });

  test('surfaces listener errors from emit', async () => {
    const app = createBatfishApp({
      projectDirectory: process.cwd(),
      rawConfig: {
        pagesDirectory: path.join(process.cwd(), 'test/core/cordis')
      },
      validationOptions: { prepareTemporaryDirectory: false }
    });
    await app.ready;
    app.ctx.batfishEvents.on('batfish/test/failure', () => {
      throw new Error('listener failed');
    });
    let caught: unknown;
    try {
      await app.ctx.batfishEvents.emit('batfish/test/failure');
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(AggregateError);
    expect((caught as AggregateError).errors[0]).toMatchObject({
      message: 'listener failed'
    });
    await app.dispose();
  });
});
