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

const managedHtmlAttributes = new WeakMap<Document, Set<string>>();
const managedBodyAttributes = new WeakMap<Document, Set<string>>();

function syncManagedAttributes(
  doc: Document,
  element: Element | null,
  attributes: Record<string, string>,
  managed: WeakMap<Document, Set<string>>
) {
  if (!element) return;
  const nextKeys = new Set(Object.keys(attributes));
  const previousKeys = managed.get(doc);
  if (previousKeys) {
    previousKeys.forEach((key) => {
      if (!nextKeys.has(key)) element.removeAttribute(key);
    });
  }
  nextKeys.forEach((key) => {
    element.setAttribute(key, attributes[key]);
  });
  managed.set(doc, nextKeys);
}

/**
 * Apply a Vue head state to the live document, replacing SSR head tags and
 * removing html/body attributes that the previous page's head state set.
 */
export function applyHeadToDocument(state: any) {
  if (typeof document === 'undefined') return;
  document.title = state.title || '';

  const htmlAttributes: Record<string, string> = {
    ...(state.htmlAttributes || {})
  };
  // Match the static renderer's default document language.
  if (!Object.prototype.hasOwnProperty.call(htmlAttributes, 'lang')) {
    htmlAttributes.lang = 'en';
  }
  syncManagedAttributes(
    document,
    document.documentElement,
    htmlAttributes,
    managedHtmlAttributes
  );
  syncManagedAttributes(
    document,
    document.body,
    state.bodyAttributes || {},
    managedBodyAttributes
  );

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

interface NormalizedVueHead {
  title: string;
  htmlAttributes: Record<string, string>;
  bodyAttributes: Record<string, string>;
  meta: Record<string, string>[];
  link: Record<string, string>[];
}

interface VueHeadOwnerRecord {
  latest: NormalizedVueHead | null;
  read: () => NormalizedVueHead;
}

interface VueHeadRegistry {
  owners: VueHeadOwnerRecord[];
}

const headRegistries = new WeakMap<object, VueHeadRegistry>();

function getHeadRegistry(state: object): VueHeadRegistry {
  let registry = headRegistries.get(state);
  if (!registry) {
    registry = { owners: [] };
    headRegistries.set(state, registry);
  }
  return registry;
}

function normalizeHead(
  head: BatfishVueHeadInput | (() => BatfishVueHeadInput)
): NormalizedVueHead {
  const value = typeof head === 'function' ? head() : head;
  return {
    title: value?.title || '',
    htmlAttributes: normalizeAttributes(value?.htmlAttributes),
    bodyAttributes: normalizeAttributes(value?.bodyAttributes),
    meta: normalizeList(value?.meta),
    link: normalizeList(value?.link)
  };
}

function assignHeadState(state: any, values: NormalizedVueHead) {
  state.title = values.title;
  state.htmlAttributes = values.htmlAttributes;
  state.bodyAttributes = values.bodyAttributes;
  state.meta = values.meta;
  state.link = values.link;
}

function clearHeadState(state: any) {
  state.title = '';
  state.htmlAttributes = {};
  state.bodyAttributes = {};
  state.meta = [];
  state.link = [];
}

/**
 * Set document head fields from a Vue page or layout component.
 *
 * During static rendering the values are serialized into the generated HTML;
 * in the browser they are applied to the live document and kept in sync when
 * reactive inputs change. When a page component and a nested layout component
 * both call `useBatfishHead`, the outer page component (registered first)
 * takes precedence, so layouts can provide defaults that pages may override.
 */
export function useBatfishHead(
  head: BatfishVueHeadInput | (() => BatfishVueHeadInput)
) {
  const state: any = inject(HEAD_KEY, null);
  if (!state) return;

  const registry = getHeadRegistry(state);
  const record: VueHeadOwnerRecord = {
    latest: null,
    read: () => normalizeHead(head)
  };
  registry.owners.push(record);

  const isActive = () => registry.owners[0] === record;

  if (typeof window !== 'undefined') {
    watchEffect(() => {
      record.latest = record.read();
      if (isActive()) {
        assignHeadState(state, record.latest);
      }
    });

    onBeforeUnmount(() => {
      const index = registry.owners.indexOf(record);
      if (index === -1) return;
      registry.owners.splice(index, 1);
      if (index !== 0) return;
      const next = registry.owners[0];
      if (next) {
        if (!next.latest) next.latest = next.read();
        assignHeadState(state, next.latest);
      } else {
        clearHeadState(state);
      }
    });
  } else if (isActive()) {
    // During SSR there are no reactive updates or unmounts: the first hook
    // registered in the tree owns the head for this render.
    record.latest = record.read();
    assignHeadState(state, record.latest);
  }
}
