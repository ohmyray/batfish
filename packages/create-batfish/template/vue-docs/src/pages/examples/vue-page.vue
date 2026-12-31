<!--
---
title: Vue page
description: A page authored as a Vue single-file component.
---
-->
<script setup>
import DocsLayout from '../../components/docs-layout.vue';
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
</script>

<template>
  <DocsLayout :front-matter="props.frontMatter" :location="props.location">
    <div class="batfish-markdown">
      <p class="vue-page-note">
        This route is rendered from a <code>.vue</code> single-file component
        using Vue SSR and hydrated in the browser by the Batfish Vue renderer.
      </p>
      <p>
        Current path: <code>{{ props.location.pathname }}</code>
      </p>
      <p>
        Return to the <a :href="prefixUrl('/')">introduction</a>.
      </p>
    </div>
  </DocsLayout>
</template>

<style scoped>
.vue-page-note {
  padding: 0.9rem 1rem;
  border-left: 3px solid var(--accent);
  border-radius: 4px;
  background: var(--bg-soft);
}
</style>
