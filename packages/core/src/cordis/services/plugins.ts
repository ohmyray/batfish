import { Context, FiberState, Service } from 'cordis';
import type { Component, Fiber } from 'cordis';
import type {
  BatfishCordisPlugin,
  BatfishPluginDescriptor,
  BatfishPluginEntry,
  BatfishPluginsContract
} from '@israyyo/batfish-types';

interface PluginRecord {
  fiber: Fiber;
  component: Component;
  lastState: string;
}

function isPluginEntry(entry: unknown): entry is BatfishPluginEntry {
  return Boolean(
    entry &&
      typeof entry === 'object' &&
      !('apply' in entry) &&
      !(entry instanceof Function) &&
      'plugin' in entry
  );
}

function normalizePluginEntry(entry: BatfishCordisPlugin): {
  component: Component;
  config?: any;
} {
  if (isPluginEntry(entry)) {
    return { component: entry.plugin, config: entry.config };
  }
  return { component: entry as Component, config: undefined };
}

/**
 * Service that mounts and tracks user plugins through Cordis fibers.
 *
 * Plugins configured in `batfish.config` or passed to `createApp({ plugins })`
 * are loaded through this service, which records their fiber state, emits
 * `batfish/plugins/change` events, and exposes `update`, `restart`, and
 * `dispose` for programmatic lifecycle control.
 */
export default class BatfishPlugins
  extends Service
  implements BatfishPluginsContract
{
  private readonly serviceContext: Context;
  private readonly records = new Map<number, PluginRecord>();

  constructor(ctx: Context) {
    super(ctx, 'batfishPlugins');
    this.serviceContext = ctx;
    ctx.on('internal/status', (fiber) => {
      const record = this.records.get(fiber.id);
      if (!record) return;
      if (record.lastState === fiber.state) return;
      record.lastState = fiber.state;
      this.emitChange('updated', record);
    });
  }

  /**
   * Mount a Cordis component or `{ plugin, config }` entry and wait until its
   * fiber settles.
   */
  async use(entry: BatfishCordisPlugin): Promise<BatfishPluginDescriptor> {
    const { component, config } = normalizePluginEntry(entry);
    const fiber = (this.serviceContext as any).use(component, config) as Fiber;
    const record: PluginRecord = {
      fiber,
      component,
      lastState: fiber.state
    };
    this.records.set(fiber.id, record);
    this.emitChange('added', record);
    try {
      await fiber;
    } catch (error) {
      this.emitChange('updated', record);
      throw error;
    }
    this.emitChange('updated', record);
    return this.describe(record);
  }

  /** Snapshot of every plugin currently mounted through this service. */
  list(): BatfishPluginDescriptor[] {
    return Array.from(this.records.values()).map((record) =>
      this.describe(record)
    );
  }

  /** Look up a mounted plugin by its Cordis fiber id. */
  get(id: number): BatfishPluginDescriptor | undefined {
    const record = this.records.get(id);
    return record ? this.describe(record) : undefined;
  }

  /**
   * Validate and apply new configuration to a mounted plugin, waiting for the
   * update to settle.
   */
  async update(id: number, config: unknown): Promise<void> {
    const record = this.requireRecord(id);
    await record.fiber.update(config);
    await record.fiber;
  }

  /** Restart a mounted plugin with its current configuration. */
  async restart(id: number): Promise<void> {
    const record = this.requireRecord(id);
    record.fiber.restart();
    await record.fiber;
  }

  /** Dispose a mounted plugin and remove it from the registry. */
  async dispose(id: number): Promise<void> {
    const record = this.requireRecord(id);
    this.records.delete(id);
    const descriptor = this.describe(record);
    await record.fiber.dispose();
    this.serviceContext.emit('batfish/plugins/change', {
      action: 'removed',
      plugin: { ...descriptor, state: FiberState.DISPOSED }
    });
  }

  private requireRecord(id: number): PluginRecord {
    const record = this.records.get(id);
    if (!record) {
      throw new Error(`No Batfish plugin is registered with fiber id ${id}`);
    }
    return record;
  }

  private describe(record: PluginRecord): BatfishPluginDescriptor {
    return {
      id: record.fiber.id,
      name: record.fiber.name,
      state: record.fiber.state,
      component: record.component,
      config: record.fiber.config
    };
  }

  private emitChange(action: 'added' | 'updated', record: PluginRecord): void {
    this.serviceContext.emit('batfish/plugins/change', {
      action,
      plugin: this.describe(record)
    });
  }
}
