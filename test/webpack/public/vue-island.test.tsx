/**
 * @vitest-environment jsdom
 */
'use strict';

import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { defineComponent, h } from 'vue';
import { VueIsland } from '../../../packages/webpack/src/public/vue-island';
import { clearCapturedServerVueIslands } from '../../../packages/webpack/src/public/vue-island-registry';

const Probe = defineComponent({
  name: 'Probe',
  props: {
    initialCount: { type: Number, default: 0 },
    step: { type: Number, default: 1 },
    label: { type: String, default: 'default-label' }
  },
  setup(props) {
    return () =>
      h(
        'output',
        { 'data-testid': 'probe' },
        `${props.initialCount}|${props.step}|${props.label}`
      );
  }
});

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  clearCapturedServerVueIslands();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
});

async function render(element: React.ReactElement) {
  await act(async () => {
    root.render(element);
  });
}

function probeText() {
  return container.querySelector('[data-testid="probe"]')?.textContent;
}

test('mounts a Vue component and stays in sync when React props change', async () => {
  await render(
    <VueIsland
      component={Probe}
      props={{ initialCount: 3, step: 2, label: 'custom' }}
    />
  );
  expect(
    container.querySelectorAll('[data-batfish-vue-island="true"]')
  ).toHaveLength(1);
  expect(probeText()).toBe('3|2|custom');

  await render(
    <VueIsland component={Probe} props={{ initialCount: 5, step: 4 }} />
  );
  expect(probeText()).toBe('5|4|default-label');

  await render(<VueIsland component={Probe} props={{ step: 7 }} />);
  expect(probeText()).toBe('0|7|default-label');

  await render(<VueIsland component={Probe} props={undefined} />);
  expect(probeText()).toBe('0|1|default-label');

  await render(
    <VueIsland component={Probe} props={{ step: 9 }} as="section" />
  );
  expect(
    container.querySelector('section[data-batfish-vue-island="true"]')
  ).not.toBeNull();
  expect(probeText()).toBe('0|9|default-label');
});
