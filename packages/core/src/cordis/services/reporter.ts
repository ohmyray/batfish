'use strict';

import { Context, Service } from 'cordis';
import { BatfishLifecycleEvent } from '@israyyo/batfish-types';
import type { BatfishProgress } from '@israyyo/batfish-types';

export default class BatfishReporter extends Service {
  private readonly serviceContext: Context;

  constructor(ctx: Context) {
    super(ctx, 'batfishReporter');
    this.serviceContext = ctx;
  }

  notify(message: string): void {
    this.serviceContext.emit(BatfishLifecycleEvent.Notification, message);
  }

  notifyAll(...messages: string[]): void {
    messages.forEach((message) => this.notify(message));
  }

  progress(update: BatfishProgress): void {
    this.serviceContext.emit(BatfishLifecycleEvent.Progress, update);
  }

  progressAt(percent: number, label: string, done = false): void {
    this.progress({ percent, label, done });
  }

  error(error: unknown): void {
    this.serviceContext.emit(BatfishLifecycleEvent.Error, error);
  }

  done(): void {
    this.serviceContext.emit(BatfishLifecycleEvent.Done);
  }
}
