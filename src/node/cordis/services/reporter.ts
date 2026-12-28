'use strict';

import { Context, Service } from 'cordis';

export default class BatfishReporter extends Service {
  constructor(ctx: Context) {
    super(ctx, 'batfishReporter');
  }

  notify(message: string): void {
    this.ctx.emit('batfish/notification', message);
  }

  notifyAll(...messages: string[]): void {
    messages.forEach((message) => this.notify(message));
  }

  progress(update: BatfishProgress): void {
    this.ctx.emit('batfish/progress', update);
  }

  progressAt(percent: number, label: string, done = false): void {
    this.progress({ percent, label, done });
  }

  error(error: unknown): void {
    this.ctx.emit('batfish/error', error);
  }

  done(): void {
    this.ctx.emit('batfish/done');
  }
}
