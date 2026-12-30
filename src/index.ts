'use strict';

import { rspack } from '@rspack/core';
import core, { type BatfishCoreApi } from '@israyyo/batfish-core';
import * as types from '@israyyo/batfish-types';

export type {
  BatfishApp,
  BatfishAppOptions,
  BatfishAssetEntry,
  BatfishAssetManifest,
  BatfishAssets,
  BatfishBabelSetting,
  BatfishCliFlagDefinition,
  BatfishCliFlags,
  BatfishCommand as BatfishCommandName,
  BatfishCommandEmitter,
  BatfishCompilerStats,
  BatfishConfig,
  BatfishConfigInput,
  BatfishConfigServiceContract,
  BatfishConfigServiceOptions,
  BatfishContext,
  BatfishCordisContext,
  BatfishCordisEventMap,
  BatfishCordisPlugin,
  BatfishErrorHandler,
  BatfishEventEmitter,
  BatfishInlineJsEntry,
  BatfishLegacyEventMap,
  BatfishLocation,
  BatfishNotificationHandler,
  BatfishOptions,
  BatfishPageData,
  BatfishPageModule,
  BatfishParsedCliArgs,
  BatfishPluginEntry,
  BatfishPostcssPlugin,
  BatfishPostcssPluginObject,
  BatfishPostcssPluginsInput,
  BatfishProgress,
  BatfishRenderHtmlPageOptions,
  BatfishRoute,
  BatfishSelectedConfig,
  BatfishSiteData,
  BatfishSitemapOptions,
  BatfishStylesheet,
  BatfishValidationOptions,
  BatfishWatcherOptions,
  BatfishWriteBabelrcOptions
} from '@israyyo/batfish-types';

export interface BatfishPublicApi extends BatfishCoreApi {
  readonly default: typeof types.default;
  readonly constants: typeof types.constants;
  readonly INLINE_CSS_MARKER: typeof types.INLINE_CSS_MARKER;
  readonly BATFISH_CSS_BASENAME: typeof types.BATFISH_CSS_BASENAME;
  readonly STATS_BASENAME: typeof types.STATS_BASENAME;
  readonly DATA_DIRECTORY: typeof types.DATA_DIRECTORY;
  readonly PAGE_EXT_GLOB: typeof types.PAGE_EXT_GLOB;
  readonly BatfishCommand: typeof types.BatfishCommand;
  readonly BatfishTarget: typeof types.BatfishTarget;
  readonly BatfishEvent: typeof types.BatfishEvent;
  readonly BatfishLifecycleEvent: typeof types.BatfishLifecycleEvent;
  readonly BatfishErrorType: typeof types.BatfishErrorType;
}

const batfish: BatfishPublicApi = {
  ...core,
  ...types,
  rspack
};

export default batfish;

export type { RouteChangeListener } from '@israyyo/batfish/modules/route-change-listeners';
