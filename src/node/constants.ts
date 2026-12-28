'use strict';

export default Object.freeze({
  INLINE_CSS_MARKER: '<!-- INLINE CSS HERE, BATFISH -->',
  BATFISH_CSS_BASENAME: 'batfish-styles.css',
  STATS_BASENAME: 'stats.json',
  DATA_DIRECTORY: 'data',
  EVENT_ERROR: 'error',
  EVENT_NOTIFICATION: 'notification',
  EVENT_PROGRESS: 'progress',
  EVENT_DONE: 'done',
  TARGET_NODE: 'node',
  TARGET_BROWSER: 'browser',
  PAGE_EXT_GLOB: `{js,jsx,ts,tsx,md}`
}) as { [key: string]: string };
