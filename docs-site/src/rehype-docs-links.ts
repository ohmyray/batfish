import path from 'node:path';
import { localizePath, type Locale } from './i18n.ts';
import { siteAssetPath } from './site-meta.ts';

const GITHUB_EXAMPLES_BASE =
  'https://github.com/ohmyray/batfish/tree/main/examples';

const EXTERNAL_URL_PATTERN = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const ASSET_PATTERN = /\.(?:png|jpe?g|gif|svg|webp|ico)$/i;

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

  if (normalizedPathname.includes('examples/')) {
    const examplesIndex = normalizedPathname.indexOf('examples/');
    const examplePath = normalizedPathname
      .slice(examplesIndex + 'examples/'.length)
      .replace(/^\/+|\/+$/g, '');
    return `${GITHUB_EXAMPLES_BASE}/${examplePath}${suffix}`;
  }

  const basename = path.posix.basename(normalizedPathname);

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
    return `${localizePath(`/${slug}/`, locale)}${suffix}`;
  }

  if (ASSET_PATTERN.test(basename)) {
    return `${siteAssetPath(basename)}${suffix}`;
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
    addHeadingAnchors(tree);
  };
}
