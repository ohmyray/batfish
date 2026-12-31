/** Shared injection key used by Batfish's Vue renderer and `useBatfishHead`. */
export const BATFISH_VUE_HEAD_KEY = Symbol.for('batfish.vue.head');

/** Reactive head payload collected while a Vue page renders. */
export interface BatfishVueHeadState {
  title: string;
  htmlAttributes: Record<string, string>;
  bodyAttributes: Record<string, string>;
  meta: Record<string, string>[];
  link: Record<string, string>[];
}

export function createInitialVueHeadState(): BatfishVueHeadState {
  return {
    title: '',
    htmlAttributes: {},
    bodyAttributes: {},
    meta: [],
    link: []
  };
}

export function resetVueHeadState(state: BatfishVueHeadState): void {
  state.title = '';
  state.htmlAttributes = {};
  state.bodyAttributes = {};
  state.meta = [];
  state.link = [];
}
