'use strict';

import type { Context } from 'cordis';
import type { BatfishWatcherOptions } from '@israyyo/batfish-types';

/**
 * Build watcher callbacks that emit shared Cordis events by default.
 * Legacy callback options are still supported for direct service callers.
 */
export function createWatcherOptions(
  ctx: Context,
  options: Partial<BatfishWatcherOptions> = {}
): BatfishWatcherOptions {
  const reporter = ctx.batfishReporter;
  return {
    onError(error) {
      reporter.error(error);
      options.onError?.(error);
    },
    onNotification(message) {
      reporter.notify(message);
      options.onNotification?.(message);
    },
    onReload(event) {
      ctx.emit('batfish/reload', event);
      options.onReload?.(event);
    },
    onFirstCompile() {
      ctx.emit('batfish/watch/first-compile');
      options.onFirstCompile?.();
    }
  };
}

/** Let a service's owning fiber dispose a watcher handle. */
export function registerWatcherCleanup(
  ctx: Context,
  stop: (() => void) | undefined
): (() => void) | undefined {
  if (typeof stop === 'function') {
    ctx.effect(() => stop);
  }
  return stop;
}
