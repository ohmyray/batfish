<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';
import { useBatfishHead } from '@israyyo/batfish/modules/vue-head';

const SITE_TITLE = "{{siteTitleJs}}";

const NAV_ITEMS = [
  { label: 'Introduction', href: '/' },
  { label: 'Getting started', href: '/guide/getting-started/' },
  { label: 'Writing Markdown', href: '/guide/markdown/' },
  { label: 'Configuration', href: '/guide/configuration/' },
  { label: 'Vue page', href: '/examples/vue-page/' },
  { label: 'TSX page', href: '/examples/tsx-page/' },
  { label: 'CLI reference', href: '/reference/cli/' }
];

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

function normalizePath(pathname) {
  const path = (pathname || '/').split(/[?#]/)[0] || '/';
  if (path.length > 1 && path.endsWith('/')) return path.slice(0, -1);
  return path;
}

const frontMatter = computed(() => props.frontMatter || {});
const headings = computed(() =>
  Array.isArray(frontMatter.value.headings)
    ? frontMatter.value.headings
    : []
);
const tocHeadings = computed(() =>
  headings.value.filter((heading) => heading.level === 2)
);
const pageTitle = computed(() => frontMatter.value.title || 'Documentation');
const description = computed(() => frontMatter.value.description || '');
const currentPath = computed(() =>
  normalizePath(props.location && props.location.pathname)
);
const pageLabel = computed(() =>
  pageTitle.value === 'Introduction'
    ? SITE_TITLE
    : `${pageTitle.value} · ${SITE_TITLE}`
);

function isActive(item) {
  return currentPath.value === normalizePath(prefixUrl(item.href));
}

const navList = ref(null);

function revealActiveNavItem() {
  if (typeof window === 'undefined') return;
  const nav = navList.value;
  if (!nav || nav.scrollWidth <= nav.clientWidth) return;
  const active = nav.querySelector('.docs-nav-link.is-active');
  if (!active) return;
  const navRect = nav.getBoundingClientRect();
  const activeRect = active.getBoundingClientRect();
  if (activeRect.left < navRect.left || activeRect.right > navRect.right) {
    nav.scrollLeft +=
      activeRect.left - navRect.left - (navRect.width - activeRect.width) / 2;
  }
}

onMounted(() => {
  nextTick(revealActiveNavItem);
});

watch(currentPath, () => {
  nextTick(revealActiveNavItem);
});

useBatfishHead(() => ({
  title: pageLabel.value,
  htmlAttributes: { lang: 'en' },
  meta: [
    { name: 'viewport', content: 'width=device-width, initial-scale=1' },
    ...(description.value
      ? [{ name: 'description', content: description.value }]
      : [])
  ],
  link: [
    {
      rel: 'icon',
      type: 'image/svg+xml',
      href: prefixUrl('/favicon.svg')
    }
  ]
}));
</script>

<template>
  <div class="site-frame">
    <a class="skip-link" href="#main-content">Skip to content</a>
    <header class="site-header">
      <div class="site-header-inner">
        <a class="site-brand" :href="prefixUrl('/')">
          <span class="site-brand-mark" aria-hidden="true" />
          <span>{{ SITE_TITLE }}</span>
        </a>
        <nav class="site-top-nav" aria-label="Primary">
          <a :href="prefixUrl('/guide/getting-started/')">Guide</a>
          <a :href="prefixUrl('/reference/cli/')">CLI</a>
        </nav>
      </div>
    </header>

    <div class="docs-layout">
      <aside class="docs-sidebar" aria-label="Documentation">
        <p class="docs-sidebar-title">Documentation</p>
        <nav>
          <ul ref="navList" class="docs-nav">
            <li v-for="item in NAV_ITEMS" :key="item.href">
              <a
                class="docs-nav-link"
                :class="{ 'is-active': isActive(item) }"
                :href="prefixUrl(item.href)"
                :aria-current="isActive(item) ? 'page' : undefined"
              >
                {{ item.label }}
              </a>
            </li>
          </ul>
        </nav>
      </aside>

      <main id="main-content" class="docs-main" tabindex="-1">
        <article class="docs-article">
          <header class="docs-article-header">
            <p class="docs-eyebrow">Documentation</p>
            <h1>{{ pageTitle }}</h1>
            <p v-if="description" class="docs-description">{{ description }}</p>
          </header>
          <div class="docs-prose"><slot /></div>
        </article>

        <aside
          v-if="tocHeadings.length > 0"
          class="docs-toc"
          aria-label="On this page"
        >
          <p class="docs-toc-title">On this page</p>
          <ul class="docs-toc-list">
            <li
              v-for="(heading, index) in tocHeadings"
              :key="`${heading.slug}-${index}`"
            >
              <a :href="`#${heading.slug}`">{{ heading.text }}</a>
            </li>
          </ul>
        </aside>
      </main>
    </div>
  </div>
</template>
