'use strict';

// Starting a worker pool costs tens of milliseconds per thread (module
// loading and postcss/htmlparser2 initialization). With the lightweight page
// filter, a large range of sites is faster in a single process; only switch to
// workers once the pages and stylesheet are heavy enough to amortize startup.
export const MIN_CSS_SIZE_FOR_WORK_ESTIMATE = 24 * 1024;
export const IN_PROCESS_WORK_BUDGET = 800 * MIN_CSS_SIZE_FOR_WORK_ESTIMATE;

export function shouldUseInProcessInlineCss(
  htmlCount: number,
  cssLength: number,
  cpuCount: number
): boolean {
  if (cpuCount <= 1) return true;
  const estimatedWork =
    htmlCount * Math.max(cssLength, MIN_CSS_SIZE_FOR_WORK_ESTIMATE);
  return estimatedWork <= IN_PROCESS_WORK_BUDGET;
}
