import path from 'node:path';
import { localizePath, prependSiteBasePath, type Locale } from './i18n.ts';
import { siteAssetPath } from './site-meta.ts';

const GITHUB_REPOSITORY_BASE = 'https://github.com/ohmyray/batfish';
const GITHUB_EXAMPLES_BASE = `${GITHUB_REPOSITORY_BASE}/tree/main/examples`;
const GITHUB_BLOB_BASE = `${GITHUB_REPOSITORY_BASE}/blob/main`;
const GITHUB_TREE_BASE = `${GITHUB_REPOSITORY_BASE}/tree/main`;

const EXTERNAL_URL_PATTERN = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const ASSET_PATTERN = /\.(?:png|jpe?g|gif|svg|webp|ico)$/i;
const SITE_PAGE_SLUGS = new Set([
  'overview',
  'configuration',
  'cli',
  'advanced-usage',
  'batfish-modules',
  'node-api',
  'architecture',
  'q-and-a'
]);

/**
 * Rewrite links copied from the repository's Markdown docs into routes served
 * by the Batfish docs site. The docs are compiled from several locations
 * (`README.md`, `docs/`, `docs/api/`, and `packages/<name>/README.md`), so the
 * rewrite is intentionally based on the target's filename and suffix.
 */
export function rewriteDocsUrl(input: string, locale: Locale = 'en'): string {
  if (
    !input ||
    input.startsWith('#') ||
    input.startsWith('//') ||
    input.startsWith('{{') ||
    EXTERNAL_URL_PATTERN.test(input)
  ) {
    return input;
  }

  const match = input.match(/^([^?#]*)(.*)$/);
  const pathname = match ? match[1] : input;
  const suffix = match ? match[2] : '';

  if (!pathname) return input;

  const normalizedPathname = pathname.replace(/\\/g, '/');

  if (normalizedPathname.startsWith('/')) {
    return `${prependSiteBasePath(normalizedPathname)}${suffix}`;
  }

  if (normalizedPathname.includes('examples/')) {
    const examplesIndex = normalizedPathname.indexOf('examples/');
    const examplePath = normalizedPathname
      .slice(examplesIndex + 'examples/'.length)
      .replace(/^\/+|\/+$/g, '');
    return `${GITHUB_EXAMPLES_BASE}/${examplePath}${suffix}`;
  }

  const basename = path.posix.basename(normalizedPathname);

  const adrMatch = normalizedPathname.match(/(?:^|\/)adr\/([^/]+\.md)$/);
  if (adrMatch) {
    return `${GITHUB_BLOB_BASE}/docs/adr/${adrMatch[1]}${suffix}`;
  }
  if (basename === 'glossary.md') {
    return `${GITHUB_BLOB_BASE}/docs/glossary.md${suffix}`;
  }
  if (basename === 'documentation.yml') {
    return `${GITHUB_BLOB_BASE}/docs/documentation.yml${suffix}`;
  }

  if (basename.endsWith('.md')) {
    const slug = basename.slice(0, -3).toLowerCase();
    if (slug === 'readme') {
      return `${localizePath('/overview/', locale)}${suffix}`;
    }
    if (slug === 'readme.zh' || slug === 'readme.zh-cn') {
      return `${localizePath('/overview/', 'zh')}${suffix}`;
    }
    if (normalizedPathname.endsWith('api/types.md')) {
      return `${localizePath('/api/types/', locale)}${suffix}`;
    }
    if (SITE_PAGE_SLUGS.has(slug)) {
      return `${localizePath(`/${slug}/`, locale)}${suffix}`;
    }
    const docsIndex = normalizedPathname.lastIndexOf('docs/');
    const repoPath =
      docsIndex === -1
        ? `docs/${basename}`
        : normalizedPathname.slice(docsIndex);
    return `${GITHUB_BLOB_BASE}/${repoPath}${suffix}`;
  }

  if (ASSET_PATTERN.test(basename)) {
    return `${siteAssetPath(basename)}${suffix}`;
  }

  const packagesIndex = normalizedPathname.indexOf('packages/');
  if (packagesIndex !== -1 && !path.posix.extname(normalizedPathname)) {
    const repoPath = normalizedPathname
      .slice(packagesIndex)
      .replace(/^\/+|\/+$/g, '');
    return `${GITHUB_TREE_BASE}/${repoPath}${suffix}`;
  }

  return input;
}

interface HastNode {
  type: string;
  value?: string;
  tagName?: string;
  properties?: Record<string, any>;
  children?: HastNode[];
}

function getNodeText(node: HastNode): string {
  if (typeof node.value === 'string') return node.value;
  if (!Array.isArray(node.children)) return '';
  return node.children.map(getNodeText).join('');
}

function removeTableOfContentsSections(node: HastNode): void {
  if (!Array.isArray(node.children)) return;
  const children = node.children;
  for (let index = 0; index < children.length; index++) {
    const child = children[index];
    const headingText = getNodeText(child).trim().toLowerCase();
    if (
      child.tagName === 'h2' &&
      (headingText === 'table of contents' || headingText === '目录')
    ) {
      let end = index + 1;
      while (
        end < children.length &&
        !(children[end].tagName && /^h[12]$/.test(children[end].tagName || ''))
      ) {
        end++;
      }
      children.splice(index, end - index);
      index--;
      continue;
    }
    removeTableOfContentsSections(child);
  }
}

function addHeadingAnchors(node: HastNode): void {
  if (!node || typeof node !== 'object') return;

  if (
    node.tagName &&
    /^h[2-4]$/.test(node.tagName) &&
    node.properties &&
    typeof node.properties.id === 'string'
  ) {
    const id = node.properties.id;
    const label = getNodeText(node).trim();
    const isChinese = /[\u3400-\u9fff]/.test(label);
    if (!Array.isArray(node.children)) node.children = [];
    node.children.push({
      type: 'element',
      tagName: 'a',
      properties: {
        href: `#${id}`,
        className: ['heading-anchor'],
        'aria-label': isChinese
          ? `指向此标题的链接：${label}`
          : `Permalink to ${label}`
      },
      children: [{ type: 'text', value: '#' }]
    });
  }

  if (Array.isArray(node.children)) {
    node.children.forEach(addHeadingAnchors);
  }
}

function makeTableFocusable(node: HastNode): void {
  if (!node || typeof node !== 'object') return;
  if (node.tagName === 'table') {
    if (!node.properties) node.properties = {};
    if (node.properties.tabIndex === undefined) {
      node.properties.tabIndex = 0;
    }
  }
  if (Array.isArray(node.children)) node.children.forEach(makeTableFocusable);
}

function rewriteNode(node: HastNode, locale: Locale): void {
  if (!node || typeof node !== 'object') return;

  if (node.tagName === 'a' && node.properties) {
    const href = node.properties.href;
    if (typeof href === 'string') {
      const rewritten = rewriteDocsUrl(href, locale);
      node.properties.href = rewritten;
      if (/^https?:\/\//.test(rewritten)) {
        node.properties.target = '_blank';
        node.properties.rel = 'noopener noreferrer';
      }
    }
  }

  if (node.tagName === 'img' && node.properties) {
    const src = node.properties.src;
    if (typeof src === 'string') {
      node.properties.src = rewriteDocsUrl(src, locale);
    }
  }

  if (Array.isArray(node.children)) {
    node.children.forEach((child) => rewriteNode(child, locale));
  }
}

export default function rehypeDocsLinks() {
  return (tree: HastNode, file?: { path?: string }): void => {
    const locale: Locale =
      file && file.path && /(?:^|[\\/])zh(?:[\\/]|$)/.test(file.path)
        ? 'zh'
        : 'en';
    removeTableOfContentsSections(tree);
    rewriteNode(tree, locale);
    makeTableFocusable(tree);
    addHeadingAnchors(tree);
  };
}
