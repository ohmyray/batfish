import type { BatfishProgress } from '@israyyo/batfish-types';
import appendTaskTime from '../../shared/time/append-task-time';
import now from '../../shared/time/now';
import { capitalize } from '../../shared/utils/helpers';

export interface BatfishBuildProgressWeights {
  prepare: number;
  client: number;
  static: number;
  css: number;
  copy: number;
  html: number;
  inlineCss: number;
  sitemap: number;
  cleanup: number;
}

export interface BatfishBuildProgressTrackerOptions {
  stylesheetsIsEmpty: boolean;
  shouldInlineCss: boolean;
  shouldGenerateSitemap: boolean;
  emitProgress: (update: BatfishProgress) => void;
  emitNotification: (message: string) => void;
}

export interface BatfishBuildProgressTracker {
  weights: BatfishBuildProgressWeights;
  totalWeight: number;
  report(label: string, done?: boolean): void;
  complete(weight: number, label: string): void;
  finish(label?: string): void;
  logTask<T>(description: string, task: () => Promise<T>): Promise<T>;
}

/**
 * Create the weighted build progress and notification tracker used by the
 * build orchestrator. Keeps progress percentages and task timing consistent
 * across build stages.
 */
export function createBuildProgressTracker(
  options: BatfishBuildProgressTrackerOptions
): BatfishBuildProgressTracker {
  const {
    stylesheetsIsEmpty,
    shouldInlineCss,
    shouldGenerateSitemap,
    emitProgress,
    emitNotification
  } = options;
  const weights: BatfishBuildProgressWeights = {
    prepare: 3,
    client: 27,
    static: 18,
    css: stylesheetsIsEmpty ? 0 : 12,
    copy: 6,
    html: 17,
    inlineCss: shouldInlineCss ? 8 : 0,
    sitemap: shouldGenerateSitemap ? 5 : 0,
    cleanup: 4
  };
  const totalWeight =
    weights.prepare +
    weights.client +
    weights.static +
    weights.css +
    weights.copy +
    weights.html +
    weights.inlineCss +
    weights.sitemap +
    weights.cleanup;
  let completedWeight = 0;

  const report = (label: string, done = false) => {
    const percent = done
      ? 100
      : Math.min(99, Math.round((completedWeight / totalWeight) * 100));
    emitProgress({ percent, label, done });
  };

  return {
    weights,
    totalWeight,
    report,
    complete(weight: number, label: string) {
      completedWeight += weight;
      report(label);
    },
    finish(label = 'Build complete') {
      completedWeight = totalWeight;
      report(label, true);
    },
    logTask<T>(description: string, task: () => Promise<T>): Promise<T> {
      emitNotification(`${capitalize(description)} ...`);
      const startTime = now();
      return task().then((result) => {
        emitNotification(appendTaskTime(`Finished ${description}`, startTime));
        return result;
      });
    }
  };
}
