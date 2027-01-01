import { createSSRApp, h } from 'vue';
import { renderToString } from '@vue/server-renderer';
import {
  getVueIslandSsrPlaceholder,
  type VueIslandSsrEntry
} from '../public/vue-island-registry';

function replacePlaceholder(
  html: string,
  placeholder: string,
  replacement: string,
  id: number
): string {
  const index = html.indexOf(placeholder);
  if (index === -1) {
    throw new Error(
      `VueIsland server-render placeholder for island ${id} was not found in the generated HTML.`
    );
  }
  return (
    html.slice(0, index) + replacement + html.slice(index + placeholder.length)
  );
}

/**
 * Render collected Vue islands with Vue SSR and inject their markup into the
 * static React page HTML. Used only by the server-side static renderer.
 */
export async function renderVueIslandsInHtml(
  rawAppHtml: string,
  entries: VueIslandSsrEntry[]
): Promise<string> {
  if (!entries.length) return rawAppHtml;
  let html = rawAppHtml;
  for (const entry of entries) {
    const app = createSSRApp({
      name: 'BatfishVueIslandRoot',
      render: () => h(entry.component, entry.props)
    });
    const islandHtml = await renderToString(app);
    html = replacePlaceholder(
      html,
      getVueIslandSsrPlaceholder(entry.id),
      islandHtml,
      entry.id
    );
  }
  return html;
}
