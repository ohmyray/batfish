// **WARNING**
// This file gets compiled by Webpack before it is executed.
// So when it is executed, the __dirname will be {outDir}/assets/.
// For any other fs activity, this file location must be taken into acconut.

import 'source-map-support/register';
import { renderHtmlPageVue } from '../render/render-html-page-vue';
import createStaticRenderPages from './static-render-pages-core';

export type {
  StaticRenderPageCacheOptions,
  StaticRenderPagesOptions,
  RenderedPageInfo,
  StaticRenderPagesResult
} from './static-render-pages-core';

export default createStaticRenderPages(renderHtmlPageVue);
