/**
 * Shared registry between server-side React rendering and the client-side
 * `VueIsland` bridge.
 *
 * The server collects Vue island entries during React's synchronous static
 * render, then renders their Vue markup asynchronously and replaces the slot
 * comments in the generated HTML. Before the client hydrates React, it captures
 * the already-rendered island markup from the DOM so the first React render
 * matches the server HTML and Vue can hydrate the existing markup.
 */

/** A Vue island registered while rendering a React page on the server. */
export interface VueIslandSsrEntry {
  id: number;
  component: any;
  props: Record<string, any>;
}

/** Collector active during one synchronous React static render. */
export interface VueIslandSsrCollector {
  entries: VueIslandSsrEntry[];
  nextId: number;
}

let activeCollector: VueIslandSsrCollector | null = null;
let clientIslandIndex = 0;
let capturedIslandHtml: string[] = [];

export function beginVueIslandSsrCollect(): VueIslandSsrCollector {
  const collector: VueIslandSsrCollector = { entries: [], nextId: 0 };
  activeCollector = collector;
  return collector;
}

export function endVueIslandSsrCollect(): void {
  activeCollector = null;
}

/**
 * Register a Vue island during server rendering. Returns its render-order id,
 * or `null` when no server collection is active.
 */
export function registerVueIslandForSsr(
  component: any,
  props: Record<string, any> | undefined
): number | null {
  if (!activeCollector) return null;
  const id = activeCollector.nextId++;
  activeCollector.entries.push({ id, component, props: { ...(props || {}) } });
  return id;
}

/** Placeholder emitted by `VueIsland` during React server rendering. */
export function getVueIslandSsrPlaceholder(id: number): string {
  return `<!--batfish-vue-island-slot:${id}-->`;
}

/**
 * Capture server-rendered Vue island markup from the DOM and reset the client
 * render-order index. Must be called before hydrating the React root.
 */
export function captureServerVueIslands(root: ParentNode | null): void {
  clientIslandIndex = 0;
  if (!root || typeof root.querySelectorAll !== 'function') {
    capturedIslandHtml = [];
    return;
  }
  capturedIslandHtml = Array.from(
    root.querySelectorAll('[data-batfish-vue-island="true"]')
  ).map((element) => element.innerHTML);
}

/** Reset captured markup when no server-rendered islands are available. */
export function clearCapturedServerVueIslands(): void {
  clientIslandIndex = 0;
  capturedIslandHtml = [];
}

/** Assign the next client island id and return matching server markup, if any. */
export function consumeClientVueIsland(): {
  id: number;
  ssrHtml: string | undefined;
} {
  const id = clientIslandIndex++;
  return { id, ssrHtml: capturedIslandHtml[id] };
}
