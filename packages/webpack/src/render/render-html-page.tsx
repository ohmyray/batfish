import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { Helmet } from 'react-helmet';
import { BatfishApp } from '../app/components/batfish-app';
import { BatfishSpaApp } from '../app/components/batfish-spa-app';
import { StaticHtmlPage } from './static-html-page';
import {
  beginVueIslandSsrCollect,
  endVueIslandSsrCollect
} from '../public/vue-island-registry';
import { renderVueIslandsInHtml } from './vue-island-ssr';
import { INLINE_CSS_MARKER } from '@israyyo/batfish-types';
import type { BatfishRenderHtmlPageOptions } from '@israyyo/batfish-types';

export function renderHtmlPage(options: BatfishRenderHtmlPageOptions) {
  return options.route.getPage().then(async (pageModule: any) => {
    // We render the page content separately from the StaticHtmlPage, because
    // the page content is what will be re-rendered when the bundled JS loads
    // so it must match exactly what batfish-app.js renders (or you get React
    // checksum errors). The rest of StaticHtmlPage will never be re-rendered
    // by React.
    let pageContent;
    if (options.spa) {
      pageContent = <BatfishSpaApp pageModule={pageModule} />;
    } else {
      pageContent = (
        <BatfishApp startingPath={options.route.path} pageModule={pageModule} />
      );
    }
    const islandCollector = beginVueIslandSsrCollect();
    let rawAppHtml: string;
    try {
      rawAppHtml = ReactDOMServer.renderToString(pageContent);
    } finally {
      endVueIslandSsrCollect();
    }

    const helmetHead = Helmet.renderStatic();
    if (islandCollector.entries.length > 0) {
      rawAppHtml = await renderVueIslandsInHtml(
        rawAppHtml,
        islandCollector.entries
      );
    }
    const reactDocument = (
      <StaticHtmlPage
        rawAppHtml={rawAppHtml}
        htmlAttributes={helmetHead.htmlAttributes.toComponent()}
        bodyAttributes={helmetHead.bodyAttributes.toComponent()}
        appendToHead={[
          helmetHead.title.toString(),
          helmetHead.base.toString(),
          helmetHead.meta.toString(),
          helmetHead.link.toString(),
          options.inlineJsScripts,
          helmetHead.script.toString(),
          INLINE_CSS_MARKER,
          options.css,
          // This comes after the inlined and dynamically loaded CSS
          // so it will override regular styles
          helmetHead.style.toString()
        ]}
        appendToBody={options.appendToBody}
      />
    );
    const html = ReactDOMServer.renderToStaticMarkup(reactDocument);
    return `<!doctype html>${html}`;
  });
}
