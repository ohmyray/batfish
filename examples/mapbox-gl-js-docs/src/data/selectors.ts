import { SITE_BASE_PATH } from '../site-config.ts';

interface PageLike {
  path: string;
  frontMatter: Record<string, any>;
}

interface SiteData {
  pages: PageLike[];
}

const TOPIC_ORDER = ['Markers', 'Animation', 'Layers', 'Interactions'];

function relativePath(pagePath: string): string {
  if (SITE_BASE_PATH !== '/' && pagePath.startsWith(SITE_BASE_PATH)) {
    return pagePath.slice(SITE_BASE_PATH.length) || '/';
  }
  return pagePath;
}

function isExamplePage(page: PageLike): boolean {
  return (
    page.frontMatter.contentType === 'example' &&
    relativePath(page.path) !== '/example/'
  );
}

function sortPages(pages: PageLike[]): PageLike[] {
  return [...pages].sort((a, b) => {
    const orderA = a.frontMatter.order ?? 100;
    const orderB = b.frontMatter.order ?? 100;
    return (
      orderA - orderB ||
      String(a.frontMatter.title || '').localeCompare(
        String(b.frontMatter.title || '')
      )
    );
  });
}

function toLink(page: PageLike) {
  return {
    title: page.frontMatter.navTitle || page.frontMatter.title,
    path: page.path,
    description: page.frontMatter.description || ''
  };
}

function buildNavigation(data: SiteData) {
  const pages = data.pages.filter(
    (page) => page.frontMatter.navigation !== false
  );
  const overview = sortPages(
    pages.filter((page) => relativePath(page.path) === '/overview/')
  ).map(toLink);
  const guides = sortPages(
    pages.filter((page) => relativePath(page.path).startsWith('/guides/'))
  ).map(toLink);
  const api = sortPages(
    pages.filter((page) => relativePath(page.path).startsWith('/api/'))
  ).map(toLink);
  const gallery = pages
    .filter((page) => relativePath(page.path) === '/example/')
    .map(toLink);
  const examplePages = sortPages(pages.filter(isExamplePage)).map(toLink);

  const sections = [
    { id: 'get-started', title: 'Get started', items: overview },
    { id: 'guides', title: 'Guides', items: guides },
    { id: 'api', title: 'API reference', items: api },
    {
      id: 'examples',
      title: 'Examples',
      items: [
        ...gallery.map((item) => ({
          ...item,
          title: item.title || 'Examples gallery'
        })),
        ...examplePages
      ]
    }
  ].filter((section) => section.items.length > 0);

  return { sections };
}

function buildExamples(data: SiteData) {
  return sortPages(data.pages.filter(isExamplePage)).map((page) => ({
    title: page.frontMatter.title,
    description: page.frontMatter.description || '',
    path: page.path,
    slug: relativePath(page.path).replace(/^\/example\/|\/$/g, ''),
    topics: page.frontMatter.topics || [],
    thumbnail: page.frontMatter.thumbnail || 'marker',
    language: page.frontMatter.language || [],
    products: page.frontMatter.products || [],
    order: page.frontMatter.order ?? 100
  }));
}

function buildFilters(data: SiteData) {
  const counts = new Map<string, number>();
  for (const page of data.pages.filter(isExamplePage)) {
    const topics = page.frontMatter.topics || [];
    for (const topic of topics) {
      counts.set(topic, (counts.get(topic) || 0) + 1);
    }
  }
  const topics = Array.from(counts.keys()).sort((a, b) => {
    const indexA = TOPIC_ORDER.indexOf(a);
    const indexB = TOPIC_ORDER.indexOf(b);
    if (indexA === -1 && indexB === -1) return a.localeCompare(b);
    if (indexA === -1) return 1;
    if (indexB === -1) return -1;
    return indexA - indexB;
  });
  return {
    topics: topics.map((name) => ({ name, count: counts.get(name) || 0 })),
    total: data.pages.filter(isExamplePage).length
  };
}

export const selectors: Record<string, (siteData: any) => unknown> = {
  navigation: buildNavigation,
  examples: buildExamples,
  filters: buildFilters
};
