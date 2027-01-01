<!--
---
title: Page not found
description: The page you requested could not be found.
---
-->
<script setup>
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
</script>

<template>
  <SiteLayout :front-matter="props.frontMatter" :location="props.location">
    <div class="batfish-markdown">
      <p class="not-found-copy">
        Sorry, we couldn't find that page. It may have been moved, renamed, or
        the link may be incorrect.
      </p>
      <p>
        <a class="not-found-action" :href="prefixUrl('/')">
          Back to the overview
        </a>
      </p>
      <p class="not-found-hint">
        You can also use the navigation links to explore the example site.
      </p>
    </div>
  </SiteLayout>
</template>
