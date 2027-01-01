/**
 * @vitest-environment jsdom
 */
'use strict';

import React, { act } from 'react';
import ReactDOMServer from 'react-dom/server';
import { hydrateRoot, type Root } from 'react-dom/client';
import { defineComponent, h } from 'vue';
import { VueIsland } from '../../../packages/webpack/src/public/vue-island';
import {
  beginVueIslandSsrCollect,
  captureServerVueIslands,
  clearCapturedServerVueIslands,
  endVueIslandSsrCollect
} from '../../../packages/webpack/src/public/vue-island-registry';
import { renderVueIslandsInHtml } from '../../../packages/webpack/src/render/vue-island-ssr';

const Probe = defineComponent({
  name: 'Probe',
  props: {
    label: { type: String, default: 'fallback' }
  },
  setup(props) {
    return () =>
      h('output', { 'data-testid': 'ssr-probe' }, `${props.label}|hydrated`);
  }
});

function renderServer(element: React.ReactElement) {
  const collector = beginVueIslandSsrCollect();
  let html: string;
  try {
    html = ReactDOMServer.renderToString(element);
  } finally {
    endVueIslandSsrCollect();
  }
  return { html, entries: collector.entries };
}

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  clearCapturedServerVueIslands();
});

afterEach(() => {
  document.body.innerHTML = '';
});

test('renders Vue islands during the React static render and injects their markup', async () => {
  const app = (
    <main>
      <VueIsland component={Probe} props={{ label: '$&ssr' }} as="section" />
      <VueIsland component={Probe} props={{ label: 'second' }} />
    </main>
  );
  const { html, entries } = renderServer(app);
  expect(entries).toHaveLength(2);
  expect(entries.map((entry) => entry.id)).toEqual([0, 1]);
  expect(html).toContain('<!--batfish-vue-island-slot:0-->');
  expect(html).toContain('<!--batfish-vue-island-slot:1-->');

  const finalHtml = await renderVueIslandsInHtml(html, entries);
  expect(finalHtml).not.toContain('batfish-vue-island-slot');
  expect(finalHtml).toContain('$&amp;ssr|hydrated');
  expect(finalHtml).toContain('second|hydrated');
  expect(finalHtml).toContain('<section');
});

test('hydrates captured server island markup without Vue or React mismatches', async () => {
  const app = (
    <main>
      <VueIsland component={Probe} props={{ label: 'captured' }} />
      <VueIsland component={Probe} props={{ label: 'second' }} as="section" />
    </main>
  );
  const { html, entries } = renderServer(app);
  const finalHtml = await renderVueIslandsInHtml(html, entries);
  const container = document.createElement('div');
  container.id = 'batfish-content';
  container.innerHTML = finalHtml;
  document.body.appendChild(container);
  expect(container.textContent).toContain('captured|hydrated');
  expect(container.textContent).toContain('second|hydrated');

  const errors: unknown[][] = [];
  const errorSpy = vi
    .spyOn(console, 'error')
    .mockImplementation((...args) => errors.push(args));
  const warnSpy = vi
    .spyOn(console, 'warn')
    .mockImplementation((...args) => errors.push(args));
  captureServerVueIslands(container);
  let root: Root | undefined;
  try {
    await act(async () => {
      root = hydrateRoot(container, app);
    });
    const wrappers = container.querySelectorAll(
      '[data-batfish-vue-island="true"]'
    ) as any;
    expect(wrappers).toHaveLength(2);
    expect(wrappers[0].__vue_app__).toBeTruthy();
    expect(wrappers[1].__vue_app__).toBeTruthy();
    expect(container.textContent).toContain('captured|hydrated');
    expect(container.textContent).toContain('second|hydrated');
    expect(errors).toEqual([]);
  } finally {
    await act(async () => {
      root?.unmount();
    });
    errorSpy.mockRestore();
    warnSpy.mockRestore();
  }
});
