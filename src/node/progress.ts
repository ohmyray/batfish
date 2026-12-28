'use strict';

import chalk from 'chalk';

const BAR_WIDTH = 24;
const SPINNER_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
const CLEAR_LINE = '\r\x1b[2K';

export interface ProgressUpdate {
  percent: number;
  label: string;
  done?: boolean;
}

export interface ProgressReporterOptions {
  stream?: NodeJS.WriteStream;
  enabled?: boolean;
  intervalMs?: number;
}

export interface ProgressReporter {
  update(update: ProgressUpdate): void;
  log(writeLog: () => void): void;
  stop(): void;
}

function createProgressReporter(
  options: ProgressReporterOptions = {}
): ProgressReporter {
  const stream = options.stream || process.stdout;
  const enabled = options.enabled !== false && Boolean(stream.isTTY);
  const intervalMs =
    options.intervalMs === undefined ? 100 : options.intervalMs;
  let state: { percent: number; label: string } | null = null;
  let stopped = false;
  let frame = 0;
  let timer: ReturnType<typeof setInterval> | null = null;

  const stopTimer = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  };

  const clearRendered = () => {
    if (state) {
      stream.write(CLEAR_LINE);
    }
  };

  const render = () => {
    if (!enabled || stopped || !state) return;
    const columns = Math.max(40, stream.columns || 80) - 1;
    const barWidth = Math.max(10, Math.min(BAR_WIDTH, columns - 28));
    const filled = Math.round((state.percent / 100) * barWidth);
    const bar =
      chalk.cyan('█'.repeat(filled)) +
      chalk.gray('░'.repeat(barWidth - filled));
    const percentText = `${String(Math.round(state.percent)).padStart(3)}%`;
    const spinner = SPINNER_FRAMES[frame % SPINNER_FRAMES.length];
    const maxLabelLength = Math.max(8, columns - barWidth - 8);
    let label = state.label;
    if (label.length > maxLabelLength) {
      label =
        maxLabelLength > 1
          ? `${label.slice(0, maxLabelLength - 1)}…`
          : label.slice(0, maxLabelLength);
    }
    stream.write(`${CLEAR_LINE}${bar} ${percentText} ${spinner} ${label}`);
  };

  const ensureTimer = () => {
    if (!enabled || stopped || timer || intervalMs <= 0) return;
    timer = setInterval(() => {
      if (!state || stopped) return;
      frame = (frame + 1) % SPINNER_FRAMES.length;
      render();
    }, intervalMs);
    if (typeof (timer as any).unref === 'function') {
      (timer as any).unref();
    }
  };

  const stop = () => {
    if (stopped) return;
    stopped = true;
    stopTimer();
    clearRendered();
    state = null;
  };

  return {
    update(update) {
      if (!enabled || stopped) return;
      if (update.done) {
        stop();
        return;
      }
      state = {
        percent: Math.max(0, Math.min(100, update.percent)),
        label: update.label || ''
      };
      render();
      ensureTimer();
    },
    log(writeLog) {
      if (!enabled || stopped || !state) {
        writeLog();
        return;
      }
      clearRendered();
      writeLog();
      render();
    },
    stop
  };
}

export default createProgressReporter;
