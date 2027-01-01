<!--
---
title: Interactive SFC
description: A Vue single-file component page with local state, scoped styles, and client-side navigation.
---
-->
<script setup>
import { computed, ref } from 'vue';
import SiteLayout from '../components/site-layout.vue';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';

const props = defineProps({
  frontMatter: {
    type: Object,
    default: () => ({})
  },
  location: {
    type: Object,
    default: () => ({ pathname: '/' })
  }
});

const count = ref(0);
const step = ref(1);
const doubled = computed(() => count.value * 2);

function increment() {
  count.value += step.value;
}

function reset() {
  count.value = 0;
  step.value = 1;
}
</script>

<template>
  <SiteLayout :front-matter="props.frontMatter" :location="props.location">
    <div class="batfish-markdown">
      <p>
        This page is a real <code>.vue</code> single-file component. Its template is
        rendered to HTML during the static build and hydrated in the browser, so the
        counter below is already interactive after the page loads.
      </p>

      <div class="demo-grid">
        <div class="demo-card">
          <p class="demo-card-label">Count</p>
          <p class="demo-card-value" data-testid="count" aria-live="polite">{{ count }}</p>
        </div>
        <div class="demo-card">
          <p class="demo-card-label">Doubled</p>
          <p class="demo-card-value" data-testid="doubled" aria-live="polite">{{ doubled }}</p>
        </div>
        <div class="demo-card">
          <p class="demo-card-label">Step</p>
          <p class="demo-card-value" data-testid="step">{{ step }}</p>
        </div>
      </div>

      <div class="demo-actions">
        <button
          class="demo-button demo-button--primary"
          type="button"
          data-testid="increment"
          @click="increment"
        >
          Add {{ step }}
        </button>
        <button
          :class="['demo-button', { 'demo-button--selected': step === 2 }]"
          type="button"
          data-testid="step-2"
          :aria-pressed="step === 2"
          @click="step = 2"
        >
          Step = 2
        </button>
        <button
          :class="['demo-button', { 'demo-button--selected': step === 5 }]"
          type="button"
          data-testid="step-5"
          :aria-pressed="step === 5"
          @click="step = 5"
        >
          Step = 5
        </button>
        <button
          class="demo-button"
          type="button"
          data-testid="reset"
          @click="reset"
        >
          Reset
        </button>
      </div>

      <p class="demo-note">
        Rendered at <code>{{ props.location.pathname }}</code> and served statically
        from <code>_batfish_site/interactive/index.html</code>. Continue to
        <a :href="prefixUrl('/markdown/')">Markdown in Vue</a> to see Markdown pages
        share the same layout.
      </p>
    </div>
  </SiteLayout>
</template>

<style scoped>
.demo-card {
  transition:
    border-color 120ms ease,
    transform 120ms ease;
}

.demo-card:hover {
  border-color: var(--accent);
  transform: translateY(-1px);
}
</style>
