import { inject, onBeforeUnmount, watchEffect } from 'vue';

const HEAD_KEY = Symbol.for('batfish.vue.head');

/** Head fields that a Vue page can set for the document being rendered. */
export interface BatfishVueHeadInput {
  title?: string;
  htmlAttributes?: Record<string, string | number | boolean | null | undefined>;
  bodyAttributes?: Record<string, string | number | boolean | null | undefined>;
  meta?: Array<Record<string, string | number | boolean | null | undefined>>;
  link?: Array<Record<string, string | number | boolean | null | undefined>>;
}

function normalizeAttributes(
  input?: Record<string, string | number | boolean | null | undefined>
): Record<string, string> {
  const result: Record<string, string> = {};
  if (!input) return result;
  Object.keys(input).forEach((key) => {
    const value = input[key];
    if (value !== undefined && value !== null && value !== false) {
      result[key] = String(value);
    }
  });
  return result;
}

function normalizeList(
  input?: Array<Record<string, string | number | boolean | null | undefined>>
): Record<string, string>[] {
  if (!Array.isArray(input)) return [];
  return input.map(normalizeAttributes).filter((item) => {
    return Object.keys(item).length > 0;
  });
}

function applyHeadToDocument(state: any) {
  if (typeof document === 'undefined') return;
  document.title = state.title || '';
  const html = document.documentElement;
  Object.keys(state.htmlAttributes || {}).forEach((key) => {
    html.setAttribute(key, state.htmlAttributes[key]);
  });
  const body = document.body;
  if (body) {
    Object.keys(state.bodyAttributes || {}).forEach((key) => {
      body.setAttribute(key, state.bodyAttributes[key]);
    });
  }
  document
    .querySelectorAll('[data-batfish-vue-head]')
    .forEach((element) => element.remove());
  (state.meta || []).forEach((attributes: Record<string, string>) => {
    const element = document.createElement('meta');
    element.setAttribute('data-batfish-vue-head', '');
    Object.keys(attributes).forEach((key) => {
      element.setAttribute(key, attributes[key]);
    });
    document.head.appendChild(element);
  });
  (state.link || []).forEach((attributes: Record<string, string>) => {
    const element = document.createElement('link');
    element.setAttribute('data-batfish-vue-head', '');
    Object.keys(attributes).forEach((key) => {
      element.setAttribute(key, attributes[key]);
    });
    document.head.appendChild(element);
  });
}

/**
 * Set document head fields from a Vue page or layout component.
 *
 * During static rendering the values are serialized into the generated HTML;
 * in the browser they are applied to the live document and kept in sync when
 * reactive inputs change.
 */
export function useBatfishHead(
  head: BatfishVueHeadInput | (() => BatfishVueHeadInput)
) {
  const state: any = inject(HEAD_KEY, null);
  if (!state) return;

  const apply = () => {
    const value = typeof head === 'function' ? head() : head;
    state.title = value?.title || '';
    state.htmlAttributes = normalizeAttributes(value?.htmlAttributes);
    state.bodyAttributes = normalizeAttributes(value?.bodyAttributes);
    state.meta = normalizeList(value?.meta);
    state.link = normalizeList(value?.link);
  };

  apply();

  if (typeof window !== 'undefined') {
    watchEffect(() => {
      apply();
      applyHeadToDocument(state);
    });
    onBeforeUnmount(() => {
      // The next page renders immediately and replaces these values. Removing
      // markers here avoids stale tags if navigation ends in a bare page.
      if (typeof document !== 'undefined') {
        document
          .querySelectorAll('[data-batfish-vue-head]')
          .forEach((element) => element.remove());
      }
    });
  }
}
