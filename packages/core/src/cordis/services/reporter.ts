'use strict';

import { Context, Service } from 'cordis';
import { BatfishLifecycleEvent } from '@israyyo/batfish-types';
import type { BatfishProgress } from '@israyyo/batfish-types';

export default class BatfishReporter extends Service {
  constructor(ctx: Context) {
    super(ctx, 'batfishReporter');
  }

  notify(message: string): void {
    this.ctx.emit(BatfishLifecycleEvent.Notification, message);
  }

  notifyAll(...messages: string[]): void {
    messages.forEach((message) => this.notify(message));
  }

  progress(update: BatfishProgress): void {
    this.ctx.emit(BatfishLifecycleEvent.Progress, update);
  }

  progressAt(percent: number, label: string, done = false): void {
    this.progress({ percent, label, done });
  }

  error(error: unknown): void {
    this.ctx.emit(BatfishLifecycleEvent.Error, error);
  }

  done(): void {
    this.ctx.emit(BatfishLifecycleEvent.Done);
  }
}
