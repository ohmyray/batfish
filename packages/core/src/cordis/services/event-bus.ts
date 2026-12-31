import { Service } from 'cordis';
import type { Context } from 'cordis';
import type {
  BatfishEventArgs,
  BatfishEventBusContract,
  BatfishEventHandler
} from '@israyyo/batfish-types';

/**
 * Event bus backed by Cordis hooks.
 *
 * `emit` uses Cordis parallel dispatch so every listener is awaited and a
 * throwing listener surfaces through the returned promise. Listeners registered
 * through `on` receive an idempotent disposer; callers should register it from
 * `ctx.effect` so plugin unmounts remove their subscriptions.
 */
export default class BatfishEventBus
  extends Service
  implements BatfishEventBusContract
{
  private readonly serviceContext: Context;

  constructor(ctx: Context) {
    super(ctx, 'batfishEvents');
    this.serviceContext = ctx;
  }

  on<E extends string>(event: E, handler: BatfishEventHandler<E>): () => void {
    const off = (this.serviceContext as any).on(event, handler as any);
    let disposed = false;
    return () => {
      if (disposed) return;
      disposed = true;
      off();
    };
  }

  async emit<E extends string>(
    event: E,
    ...args: BatfishEventArgs<E>
  ): Promise<void> {
    await (this.serviceContext as any).parallel(event, ...args);
  }
}
