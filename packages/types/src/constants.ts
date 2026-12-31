import { BatfishEvent, BatfishTarget } from './enums';

/** Placeholder in HTML where Batfish injects inlined CSS. */
export const INLINE_CSS_MARKER = '<!-- INLINE CSS HERE, BATFISH -->';
/** Bundled stylesheet filename produced by Batfish. */
export const BATFISH_CSS_BASENAME = 'batfish-styles.css';
/** Webpack stats filename when `webpack.stats` is enabled. */
export const STATS_BASENAME = 'stats.json';
/** Subdirectory of the temporary directory used for generated data modules. */
export const DATA_DIRECTORY = 'data';
/** Glob fragment matching all page source extensions. */
export const PAGE_EXT_GLOB = '{js,jsx,ts,tsx,md}';
/** Page source extensions enabled when Vue is the renderer. */
export const VUE_PAGE_EXT_GLOB = '{js,jsx,ts,tsx,md,vue}';
export function getPageExtGlob(framework?: string): string {
  return framework === 'vue' ? VUE_PAGE_EXT_GLOB : PAGE_EXT_GLOB;
}

/**
 * Frozen collection of Batfish constants kept for backwards compatibility.
 *
 * New code can import the individual constants or the enums directly.
 */
export const constants = Object.freeze({
  INLINE_CSS_MARKER,
  BATFISH_CSS_BASENAME,
  STATS_BASENAME,
  DATA_DIRECTORY,
  EVENT_ERROR: BatfishEvent.Error,
  EVENT_NOTIFICATION: BatfishEvent.Notification,
  EVENT_PROGRESS: BatfishEvent.Progress,
  EVENT_DONE: BatfishEvent.Done,
  TARGET_NODE: BatfishTarget.Node,
  TARGET_BROWSER: BatfishTarget.Browser,
  PAGE_EXT_GLOB
});

/** Type of the frozen `constants` object. */
export type BatfishConstants = typeof constants;

export default constants;
