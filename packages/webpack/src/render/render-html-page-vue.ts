import { createSSRApp } from 'vue';
import { renderToString } from '@vue/server-renderer';
import { createBatfishVueRoot } from '../vue/create-vue-root';
import { createInitialVueHeadState } from '../vue/head-state';
import { INLINE_CSS_MARKER } from '@israyyo/batfish-types';
import type { BatfishRenderHtmlPageOptions } from '@israyyo/batfish-types';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function serializeAttributes(attributes: Record<string, string>): string {
  return Object.keys(attributes)
    .map((key) => ` ${key}="${escapeHtml(attributes[key])}"`)
    .join('');
}

function serializeTag(tagName: string, attributes: Record<string, string>) {
  return `<${tagName}${serializeAttributes(attributes)}>`;
}

/**
 * Render one Vue page to a complete HTML document using Vue SSR and the head
 * state collected by `useBatfishHead`.
 */
export async function renderHtmlPageVue(
  options: BatfishRenderHtmlPageOptions
): Promise<string> {
  const pageModule = await options.route.getPage();
  const headState = createInitialVueHeadState();
  const root = createBatfishVueRoot({
    startingPath: options.route.path,
    pageModule,
    spa: options.spa,
    headState
  });
  const app = createSSRApp(root.component);
  const appHtml = await renderToString(app);

  const frontMatter = pageModule.props?.frontMatter || {};
  const htmlAttributes: Record<string, string> = {
    lang: 'en',
    ...(headState.htmlAttributes || {})
  };
  const bodyAttributes = headState.bodyAttributes || {};
  const title = headState.title || frontMatter.title || '';

  const metaAttributes = (headState.meta || []).map((item) => ({ ...item }));
  const hasDescription = metaAttributes.some(
    (item) => item.name === 'description'
  );
  if (!hasDescription && frontMatter.description) {
    metaAttributes.push({
      name: 'description',
      content: String(frontMatter.description)
    });
  }

  const headParts: string[] = [`<meta charset="utf-8">`];
  if (title) {
    headParts.push(`<title>${escapeHtml(title)}</title>`);
  }
  // Mark rendered head tags so client-side `useBatfishHead` updates replace
  // the SSR tags instead of appending duplicate meta/link elements.
  metaAttributes.forEach((attributes) => {
    headParts.push(
      serializeTag('meta', {
        ...attributes,
        'data-batfish-vue-head': ''
      })
    );
  });
  (headState.link || []).forEach((attributes) => {
    headParts.push(
      serializeTag('link', {
        ...attributes,
        'data-batfish-vue-head': ''
      })
    );
  });
  if (options.inlineJsScripts) {
    headParts.push(options.inlineJsScripts);
  }
  headParts.push(INLINE_CSS_MARKER);
  if (options.css) {
    headParts.push(options.css);
  }

  const bodyParts = [
    `<div id="batfish-content">${appHtml}</div>`,
    ...(options.appendToBody || [])
  ];

  return (
    '<!doctype html>' +
    `<html${serializeAttributes(htmlAttributes)}>` +
    `<head>${headParts.join('\n')}</head>` +
    `<body${serializeAttributes(bodyAttributes)}>${bodyParts.join(
      '\n'
    )}</body>` +
    '</html>'
  );
}

export default renderHtmlPageVue;
