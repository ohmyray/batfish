import { SITE_BASE_PATH } from '../site-config.ts';

interface HastNode {
  type?: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, any>;
  children?: HastNode[];
}

function isExternal(href: string): boolean {
  return /^(?:https?:)?\/\//.test(href) || /^(?:mailto|tel):/.test(href);
}

function prefixPath(href: string): string {
  if (SITE_BASE_PATH === '/' || !href.startsWith('/')) return href;
  if (href === SITE_BASE_PATH || href.startsWith(`${SITE_BASE_PATH}/`)) {
    return href;
  }
  return `${SITE_BASE_PATH}${href}`;
}

// A tiny rehype plugin that mirrors the downstream docs site's Markdown
// pipeline: internal root-relative links are prefixed with the site base path,
// external links get safe new-tab attributes, and tables get a shared class.
export default function rehypeSiteLinks() {
  return (tree: HastNode) => {
    const walk = (node: HastNode) => {
      if (node.tagName === 'a' && node.properties) {
        const href = node.properties.href;
        if (typeof href === 'string') {
          if (href.startsWith('/') && !href.startsWith('//')) {
            node.properties.href = prefixPath(href);
          } else if (isExternal(href)) {
            node.properties.target = '_blank';
            node.properties.rel = 'noreferrer noopener';
          }
        }
      }
      if (node.tagName === 'table') {
        node.properties = {
          ...node.properties,
          className: ['doc-table']
        };
      }
      if (node.tagName === 'img' && node.properties) {
        node.properties.loading = 'lazy';
        node.properties.decoding = 'async';
      }
      if (node.children) {
        node.children.forEach(walk);
      }
    };
    walk(tree);
  };
}
