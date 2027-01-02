# Batfish 类型 API

本页面是 `packages/types/src` 公共 API 的中文参考。英文自动生成版本（由 `npm run build-docs` 生成）位于 [Batfish Types API](/api/types/)。

`@israyyo/batfish-types` 的默认导出是冻结的 `constants` 对象。
所有枚举与常量都可以从包根导入，每个接口或类型别名都以仅类型导出提供。

## 枚举

CLI、Node API、Cordis 运行时与类型包共享的运行时枚举。

### `BatfishCommand`

Batfish 可执行文件支持的 CLI 命令。

| 成员 | 值 | 说明 |
| --- | --- | --- |
| `Start` | `'start'` | 启动带实时刷新的开发服务器。 |
| `Build` | `'build'` | 构建生产静态站点。 |
| `ServeStatic` | `'serve-static'` | 托管已构建的静态站点。 |
| `WriteBabelrc` | `'write-babelrc'` | 根据 Batfish 的 Babel 默认配置写出 `.babelrc` 文件。 |

### `BatfishTarget`

Batfish 的 Babel 与 Rspack 配置支持的编译目标。

| 成员 | 值 | 说明 |
| --- | --- | --- |
| `Node` | `'node'` | 为静态 HTML 渲染 bundle 指定 Node.js 目标。 |
| `Browser` | `'browser'` | 为客户端应用 bundle 指定浏览器目标。 |

### `BatfishEvent`

公共 Node API 与 CLI 触发的旧版 `EventEmitter` 事件名。

| 成员 | 值 | 说明 |
| --- | --- | --- |
| `Error` | `'error'` | 命令失败时触发，监听器接收 `Error`。 |
| `Notification` | `'notification'` | 命令产生的日志消息。 |
| `Progress` | `'progress'` | 构建期间携带 `BatfishProgress` 更新触发。 |
| `Done` | `'done'` | 构建成功完成时触发。 |

### `BatfishLifecycleEvent`

Batfish 运行时触发的 Cordis 生命周期与传输事件名，也可用于通过 `ctx.on` 注册类型安全的 Cordis 监听器。

| 成员 | 值 | 说明 |
| --- | --- | --- |
| `Notification` | `'batfish/notification'` | 用于 CLI/日志输出的字符串通知。 |
| `Progress` | `'batfish/progress'` | 包含百分比、标签与完成状态的进度更新。 |
| `Error` | `'batfish/error'` | 配置、插件加载或执行期间抛出的错误。 |
| `Done` | `'batfish/done'` | 命令成功完成。 |
| `BuildBefore` | `'batfish/build/before'` | 配置与服务就绪、构建开始前触发。 |
| `BuildAfter` | `'batfish/build/after'` | 静态站点写入并清理完成后触发。 |
| `StartReady` | `'batfish/start/ready'` | 开发服务器准备好提供首个编译 bundle 时触发。 |
| `StartError` | `'batfish/start/error'` | 开发服务器启动失败（例如 `strictPort` 检测到端口冲突）时触发。 |
| `ServerListening` | `'batfish/server/listening'` | 静态或开发 HTTP 服务器开始监听时触发。 |
| `WriteBabelrc` | `'batfish/write-babelrc'` | `write-babelrc` 写出配置文件后触发。 |

### `BatfishErrorType`

Batfish `errorTypes` 注册表中构造器使用的规范名称。

| 成员 | 值 | 说明 |
| --- | --- | --- |
| `ConfigFatalError` | `'ConfigFatalError'` | 阻止命令运行的致命配置问题。 |
| `ConfigValidationError` | `'ConfigValidationErrors'` | 一个或多个配置字段未通过 schema 校验。 |
| `WebpackFatalError` | `'WebpackFatalError'` | Rspack 未能产出可用编译结果。 |
| `WebpackCompilationError` | `'WebpackCompilationError'` | Rspack 报告编译错误。 |
| `WebpackNodeParseError` | `'WebpackNodeParseError'` | 页面为 Node 渲染解析或编译时失败。 |
| `WebpackNodeExecutionError` | `'WebpackNodeExecutionError'` | 生成的静态渲染代码在 Node 中执行时抛错。 |
| `CssCompilationError` | `'CssCompilationError'` | PostCSS 或样式表收集失败。 |
| `FrontMatterError` | `'FrontMatterError'` | YAML/TOML/JSON front matter 解析失败。 |

## 常量

Batfish 导出的运行时常量与兼容旧版的常量名。

- `INLINE_CSS_MARKER`：HTML 中注入内联 CSS 的占位符，值为 `'<!-- INLINE CSS HERE, BATFISH -->'`。
- `BATFISH_CSS_BASENAME`：Batfish 生成的打包样式表文件名，值为 `'batfish-styles.css'`。
- `STATS_BASENAME`：启用 `webpack.stats` 时的 stats 文件名，值为 `'stats.json'`。
- `DATA_DIRECTORY`：临时目录中用于存放生成数据模块的子目录，值为 `'data'`。
- `PAGE_EXT_GLOB`：匹配所有页面源码扩展名的 glob 片段，值为 `'{js,jsx,ts,tsx,md}'`。
- `constants`：为兼容旧版而保留的冻结常量集合。新代码可直接导入单个常量或枚举。

### `BatfishConstants`

冻结 `constants` 对象的类型。

```ts
type BatfishConstants = typeof constants;
```

## 事件与进度

事件负载映射、处理器与进度快照。

### `BatfishNotificationHandler`

每条可读日志消息触发时调用的回调。

```ts
type BatfishNotificationHandler = (message: string) => void;
```

### `BatfishErrorHandler`

Batfish 命令遇到错误时调用的回调。

```ts
type BatfishErrorHandler = (error: unknown) => void;
```

### `BatfishProgress`

构建或开发服务器启动期间报告的进度快照。

| 成员 | 类型 | 说明 |
| --- | --- | --- |
| `percent` | `number` | 0 到 100 的完成百分比。 |
| `label` | `string` | 当前阶段的简短描述。 |
| `done?` | `boolean` | 该更新是否表示最终完成。 |

### `BatfishLegacyEventMap`

旧版 Node API `EventEmitter` 事件的负载映射：`error` 为 `unknown`，`notification` 为 `string`，`progress` 为 `BatfishProgress`，`done` 为 `undefined`。

### `BatfishCordisEventMap`

Batfish 运行时触发的类型安全 Cordis 事件负载映射，对应 `BatfishLifecycleEvent` 中的事件名，例如 `'batfish/progress'` 为 `BatfishProgress`，`'batfish/build/before'` 与 `'batfish/build/after'` 为 `BatfishConfig`，`'batfish/start/ready'` 为端口号 `number`，`'batfish/start/error'` 为启动失败的错误 `unknown`，`'batfish/write-babelrc'` 为输出路径 `string`；还包括 `'batfish/reload'`、`'batfish/watch/first-compile'`、`'batfish/webpack/client-config'`、`'batfish/webpack/static-config'`、`'batfish/css/before'`、`'batfish/css/after'`、`'batfish/html/before'` 与 `'batfish/html/after'`。

## 配置

输入与解析后的配置结构、插件钩子与应用选项。

### `BatfishOptions`

Batfish Node API 接受的共享命令与辅助选项，包含 `target`、`outDir`、`projectDirectory`、`pushState`、`scrollToTop`、`onError`、`onNotification`、`onFirstCompile` 以及字符串索引签名。

### `BatfishValidationOptions`

校验并准备 Batfish 配置时传入的选项：`prepareTemporaryDirectory?` 控制校验期间是否创建并清空临时目录。

### `BatfishWatcherOptions`

监听器与 listener 辅助函数接受的选项，继承 `BatfishOptions`，并要求 `onError` 与 `onNotification`。

### `BatfishStylesheet`

`styles` 接受的样式表条目，支持嵌套数组：

```ts
type BatfishStylesheet = string | BatfishStylesheet[];
```

### `BatfishBabelSetting`

Batfish 配置接受的 Babel 插件或 preset 条目：

```ts
type BatfishBabelSetting = string | ((...args: any[]) => any);
```

### `BatfishPostcssPluginObject`

PostCSS 插件函数或 PostCSS 8 插件对象，包含 `postcssPlugin: string` 与索引签名。

### `BatfishPostcssPlugin`

`postcss.plugins` 接受的 PostCSS 插件：`BatfishPostcssPluginObject` 或函数。

### `BatfishPostcssPluginsInput`

`postcss.plugins` 接受的函数或数组：单个插件、插件数组，或接收默认插件数组并返回插件数组的函数。

### `BatfishInlineJsEntry`

内联进生成静态 HTML 的脚本条目：`filename` 为 JS 文件绝对路径，`uglify?` 设为 `false` 可跳过 UglifyJS 压缩。

### `BatfishSitemapOptions`

控制 sitemap 生成的选项：

- `ignoreFile?`：指向导出忽略路径的 JS 模块。
- `alternates?`：接收站点相对输出路径并返回多语言 `BatfishSitemapAlternate[]` 的解析函数，用于输出 `xhtml:link` 语言替代项。

### `BatfishSitemapAlternate`

sitemap 中一条语言替代链接：`hreflang` 为 BCP 47 语言标签，`href` 为绝对 URL。

### `BatfishSitemapAlternateResolver`

`(pathname: string) => BatfishSitemapAlternate[] | undefined`，`pathname` 不含前导斜杠和 `base`。

### `BatfishWebpackConfigClientTransform`

生成的客户端 Rspack 配置的转换钩子：`(config: any) => any`。

### `BatfishWebpackConfigStaticTransform`

生成的静态渲染 Rspack 配置的转换钩子：`(config: any) => any`。

### `BatfishPluginEntry`

Cordis 插件组件，或组件与配置配对的条目：`plugin` 为 Cordis 组件（函数、类或带 `apply` 的对象），`config?` 传给 `apply(ctx, config)`。

### `BatfishCordisPlugin`

`plugins` 配置项接受的插件值：

```ts
type BatfishCordisPlugin = Component | BatfishPluginEntry;
```

### `SiteConfigInput`

`batfish.config.js` 或 Node API 调用方传入的原始配置对象。所有属性都是可选的，`validateConfig` 会应用默认值并校验。

| 成员 | 类型 | 说明 |
| --- | --- | --- |
| `base?` | `string` | 站点部署的根相对基础路径（同 VitePress/Vite 的 `base`）。 |
| `origin?` | `string` | 站点部署的源。 |
| `assetsDir?` | `string` | 生成静态资源的目录名。 |
| `appWrapper?` | `string` | 包裹根应用的组件绝对路径。 |
| `styles?` | `BatfishStylesheet[]` | 样式表 URL、绝对路径或 glob，可嵌套数组。 |
| `browsers?` | `string \| string[]` | 生产/客户端构建使用的 Browserslist 查询。 |
| `devBrowsers?` | `string \| string[] \| false` | 开发构建使用的 Browserslist 查询或 `false`。 |
| `srcDir?` | `string` | 页面源码目录绝对路径。 |
| `outDir?` | `string` | 静态构建输出目录绝对路径。 |
| `cacheDir?` | `string` | 缓存与临时工作目录绝对路径。 |
| `data?` | `Record<string, (siteData: BatfishSiteData) => unknown>` | 数据 selector 函数映射。 |
| `vendor?` | `string[]` | 额外加入客户端 vendor bundle 的模块。 |
| `router?` | `BatfishRouterConfigInput` | 按用途分组的客户端路由行为。 |
| `webpack?` | `BatfishWebpackConfigInput` | 按用途分组的 Rspack 构建扩展。 |
| `plugins?` | `SiteConfigPluginsInput` | 命令运行前加载的额外 Cordis 插件。 |
| `babel?` | `BatfishBabelConfigInput` | 按用途分组的 Babel loader 扩展。 |
| `postcss?` | `BatfishPostcssConfigInput` | 按用途分组的 PostCSS 扩展。 |
| `assetsInclude?` | `string[] \| ((defaults: string[]) => string[])` | file-loader 处理的扩展名或其转换函数。 |
| `markdown?` | `Record<string, any>` | `@mapbox/jsxtreme-markdown-loader` 的选项。 |
| `pageCss?` | `boolean` | 是否按页面处理从页面导入的 CSS。 |
| `inlineCss?` | `boolean` | 静态 HTML 是否内联所需 CSS 并延迟其余 CSS。 |
| `promisePolyfill?` | `boolean` | 是否在客户端入口包含 Promise polyfill。 |
| `inlineJs?` | `BatfishInlineJsEntry[]` | 内联进静态 HTML 的 JS 文件。 |
| `production?` | `boolean` | 是否启用生产优化构建。 |
| `devtool?` | `BatfishDevtoolConfigInput` | 按构建模式分组的 Rspack devtool 设置。 |
| `emptyOutDir?` | `boolean` | 构建前是否清空 `outDir`。 |
| `incremental?` | `boolean` | 是否按页面缓存静态 HTML，并在编译、资源、CSS 与配置输入未变化时跳过完全未变化的构建。 |
| `pages?` | `BatfishPagesConfigInput` | 按用途分组的页面包含、复制与忽略配置。 |
| `host?` | `string` | 开发服务器监听的主机名或 IP 地址。 |
| `port?` | `number` | 开发服务器首选端口。 |
| `strictPort?` | `boolean` | 首选端口被占用时是否直接报错而不是自动选择其他端口。 |
| `verbose?` | `boolean` | 是否输出额外构建诊断信息。 |
| `spa?` | `boolean` | 是否以单页应用模式构建。 |
| `sitemap?` | `boolean \| BatfishSitemapOptions` | sitemap 开关或选项。 |

### `BatfishConfigInput`

> **已废弃：** 请使用 `SiteConfigInput`。旧扁平键仍会被接受。

```ts
type BatfishConfigInput = SiteConfigInput;
```

### `BatfishWebpackStaticConfigInput`

`webpack.static` 下接受的 Rspack 静态构建扩展。

| 成员 | 类型 | 说明 |
| --- | --- | --- |
| `ignore?` | `any` | 静态构建中忽略模块的 Rspack 条件。 |
| `stubComponents?` | `string[]` | 静态构建中 stub 的 React 组件绝对路径。 |

### `BatfishWebpackConfigInput`

`webpack` 下接受的 Rspack 构建扩展。

| 成员 | 类型 | 说明 |
| --- | --- | --- |
| `loaders?` | `Record<string, any>[]` | 额外 Rspack 模块规则。 |
| `plugins?` | `any[]` | 同时应用于客户端与静态构建的 Rspack 插件。 |
| `static?` | `BatfishWebpackStaticConfigInput` | 静态构建特有的 Rspack 扩展。 |
| `clientTransform?` | `BatfishWebpackConfigClientTransform` | 在返回前转换客户端 Rspack 配置。 |
| `staticTransform?` | `BatfishWebpackConfigStaticTransform` | 在返回前转换静态 Rspack 配置。 |
| `stats?` | `boolean` | 是否输出 Rspack stats。 |

### `BatfishWebpackConfig`

解析后的 Rspack 构建扩展。

| 成员 | 类型 | 说明 |
| --- | --- | --- |
| `loaders?` | `Record<string, any>[]` | 额外 Rspack 模块规则。 |
| `plugins?` | `any[]` | 同时应用于客户端与静态构建的 Rspack 插件。 |
| `static` | `{ ignore?: any; stubComponents: string[]; }` | 静态构建特有的 Rspack 扩展。 |
| `clientTransform?` | `BatfishWebpackConfigClientTransform` | 客户端配置转换函数。 |
| `staticTransform?` | `BatfishWebpackConfigStaticTransform` | 静态配置转换函数。 |
| `stats` | `boolean` | 是否输出 Rspack stats。 |

### `BatfishBabelConfigInput`

`babel` 下接受的 Babel loader 扩展。

| 成员 | 类型 | 说明 |
| --- | --- | --- |
| `plugins?` | `BatfishBabelSetting[]` | 额外 Babel 插件。 |
| `presets?` | `BatfishBabelSetting[]` | 额外 Babel presets。 |
| `presetEnv?` | `Record<string, any>` | 传给 `@babel/preset-env` 的选项。 |
| `exclude?` | `any` | 排除 Babel/SWC 加载文件的 Rspack 条件。 |
| `include?` | `any[]` | 包含 Babel/SWC 加载文件的 Rspack 条件。 |

### `BatfishBabelConfig`

解析后的 Babel loader 扩展。

| 成员 | 类型 | 说明 |
| --- | --- | --- |
| `plugins` | `BatfishBabelSetting[]` | 额外 Babel 插件。 |
| `presets` | `BatfishBabelSetting[]` | 额外 Babel presets。 |
| `presetEnv?` | `Record<string, any>` | 传给 `@babel/preset-env` 的选项。 |
| `exclude` | `any` | 排除 Babel/SWC 加载文件的 Rspack 条件。 |
| `include` | `any[]` | 包含 Babel/SWC 加载文件的 Rspack 条件。 |

### `BatfishPostcssConfigInput`

`postcss` 下接受的 PostCSS 扩展。

| 成员 | 类型 | 说明 |
| --- | --- | --- |
| `plugins?` | `BatfishPostcssPluginsInput` | PostCSS 插件或接收默认插件的函数。 |

### `BatfishPostcssConfig`

解析后的 PostCSS 扩展。

| 成员 | 类型 | 说明 |
| --- | --- | --- |
| `plugins` | `BatfishPostcssPlugin[]` | 解析后的 PostCSS 插件数组。 |

### `BatfishRouterConfigInput`

`router` 下接受的客户端路由行为。

| 成员 | 类型 | 说明 |
| --- | --- | --- |
| `links?` | `boolean` | 是否拦截内部链接以进行客户端导航。 |
| `prefetch?` | `boolean` | 内部链接在悬停、聚焦或触摸时是否预取页面 chunk。 |
| `progress?` | `boolean` | 较慢的路由切换期间是否显示顶部细进度条。 |
| `scrollRestoration?` | `boolean` | 导航时是否由 Batfish 管理浏览器滚动恢复。 |

### `BatfishRouterConfig`

解析后的客户端路由行为。

| 成员 | 类型 | 说明 |
| --- | --- | --- |
| `links` | `boolean` | 是否拦截内部链接。 |
| `prefetch` | `boolean` | 是否按意图预取页面 chunk。 |
| `progress` | `boolean` | 是否显示路由切换进度条。 |
| `scrollRestoration` | `boolean` | 是否管理滚动恢复。 |

### `BatfishDevtoolConfigInput`

`devtool` 下接受的 Rspack devtool 设置。

| 成员 | 类型 | 说明 |
| --- | --- | --- |
| `development?` | `string \| false` | 开发构建的 devtool；`false` 关闭 source map。 |
| `production?` | `string \| false` | 生产构建的 devtool；`false` 关闭 source map。 |

### `BatfishDevtoolConfig`

解析后的 Rspack devtool 设置。

| 成员 | 类型 | 说明 |
| --- | --- | --- |
| `development` | `string \| false` | 开发构建的 devtool。 |
| `production` | `string \| false` | 生产构建的 devtool。 |

### `BatfishPagesConfigInput`

`srcDir` 下按用途分组的页面包含、复制与忽略配置。

| 成员 | 类型 | 说明 |
| --- | --- | --- |
| `include?` | `string[]` | 构建时包含的页面 glob。 |
| `copy?` | `string[]` | 原样复制到输出、不编译为页面的页面目录 glob。 |
| `ignore?` | `string[]` | 不复制到输出、也不参与页面发现的页面目录内 glob。 |

### `BatfishPagesConfig`

解析后的页面匹配与复制选项。

| 成员 | 类型 | 说明 |
| --- | --- | --- |
| `include?` | `string[]` | 构建时包含的页面 glob。 |
| `copy?` | `string[]` | 原样复制到输出的页面目录 glob。 |
| `ignore?` | `string[]` | 忽略的页面目录内 glob。 |

### `SiteConfig`

应用默认值并完整校验后的 Batfish 配置，没有默认值的属性仍为可选。其字段与 `SiteConfigInput` 对应，必填属性包含 `base`、`assetsDir`、`appWrapper`、`styles`、`browsers`、`devBrowsers`、`srcDir`、`outDir`、`cacheDir`、`router`、`webpack`、`babel`、`postcss`、`assetsInclude`、`markdown`、`pageCss`、`inlineCss`、`promisePolyfill`、`production`、`devtool`、`emptyOutDir`、`incremental`、`pages`、`port`、`strictPort`、`verbose`、`spa` 与 `sitemap` 等，另有可选的 `host`。

### `BatfishConfig`

> **已废弃：** 请使用 `SiteConfig`。

```ts
type BatfishConfig = SiteConfig;
```

### `BatfishSiteData`

传给 data selector 函数的站点数据：`pages` 为每个已发现页面的元数据 `BatfishPageData[]`。

### `BatfishConfigServiceOptions`

构造配置服务时传入的选项：`rawConfig?`、`projectDirectory?`、`validationOptions?`。

### `BatfishSelectedConfig`

发送给客户端应用 context 模块的解析后设置：`base`、`origin` 与 `router`（包含 `links`、`prefetch`、`progress` 与 `scrollRestoration`）。

### `BatfishAppOptions`

`createApp` Cordis 应用入口的选项：`command?`、`rawConfig?`、`projectDirectory?`、`validationOptions?`、`commandOptions?` 与 `plugins?`。

### `BatfishWriteBabelrcOptions`

`writeBabelrc` 与 `batfishBabelrc` 服务接受的选项：`outDir?`、`projectDirectory?`、`target?`。

### `BatfishWriteBabelrcCommandOptions`

`write-babelrc` 命令插件接受的选项，继承 `BatfishWriteBabelrcOptions` 并允许额外字符串索引。

### `BatfishConfigServiceLike`

配置服务接口契约暴露的运行时辅助类型别名：`BatfishConfigServiceContract`。

## 页面与渲染

页面元数据、路由、context 数据与 HTML 渲染选项。

### `BatfishLocation`

Batfish 路由辅助函数捕获的浏览器 location 字段：`pathname` 为 URL 路径，`search?` 为带前导 `?` 的查询字符串，`hash?` 为带前导 `#` 的片段。

### `BatfishPageData`

单个页面源码文件发现的元数据：`filePath`（绝对路径）、`path`（分配的 URL 路径）、`frontMatter`（解析后的 front matter 对象）、`is404?`（是否为自定义 404 路由）。

### `BatfishPageModule`

路由加载的组件与 props：`component` 为默认导出的页面组件，`props?` 为注入页面组件的 props（包括 front matter）。

### `BatfishRoute`

客户端路由与静态渲染器使用的路由条目：`path`、`is404?`、`internalRouting?` 与 `getPage()` 异步加载器。

### `BatfishContext`

生成的 `batfish-internal/context` 模块结构：`selectedConfig`、按路径排序的 `routes` 以及无匹配路由时使用的 `notFoundRoute`。

### `BatfishRenderHtmlPageOptions`

静态 HTML 页面渲染器接受的选项：`route`、`inlineJsScripts`、`css`、`appendToBody` 与 `spa`。

## 编译器与资源

Rspack 编译器统计与资源清单结构。

### `BatfishCompilerStats`

Batfish 使用的 Rspack 多编译器 stats 对象：`startTime`、`endTime`、`hash?`、`compilation?`、`toJson()`、`toString()` 与 `hasErrors()`。

### `BatfishAssetEntry`

Batfish 资源清单插件写入 `assets.json` 的条目：`js?`、`css?` 及字符串索引签名。

### `BatfishAssetManifest`

客户端构建写出的资源清单：`app?`、`vendor?` 及按入口名索引的条目。

### `BatfishAssets`

生成的 Rspack 客户端资源清单类型视图别名：`BatfishAssetManifest`。

## Cordis 服务与应用

Cordis context 上暴露的服务契约与应用句柄。

### `BatfishEventEmitter`

公共 Node API 使用的最小 EventEmitter 契约：`on`、`once`、`emit` 与 `removeListener`。

### `BatfishCommandEmitter`

命令辅助函数返回的 EventEmitter：在 `BatfishEventEmitter` 基础上通过 `app`、`ctx` 与 `dispose()` 关联到背后的 Cordis 应用。

### `BatfishConfigServiceContract`

校验后的配置服务（`batfishConfig`）契约，暴露 `rawConfig`、`projectDirectory`、`config`、`outDir`、`assetsDirectory`、`assetsConfig`、`stylesheetsIsEmpty`、`shouldInlineCss` 与 `shouldGenerateSitemap`。

### `BatfishReporterContract`

事件与进度报告服务（`batfishReporter`）契约：`notify`、`notifyAll`、`progress`、`progressAt`、`error` 与 `done`。

### `BatfishWorkspaceContract`

输出与临时目录清理服务（`batfishWorkspace`）契约：`clearOutput(config)` 与 `cleanUpTempFiles(config)`。

### `BatfishFrameworkContract`

框架编译依赖解析服务（`batfishFramework`）契约：暴露当前 `framework`、`isVueFramework`、`usesVueCompiler`，并按需从项目解析 React/Vue 编译所需的可选依赖（`resolveVueLoader`、`resolveVueBabelJsxPlugin`、`resolveReactBabelPreset`、`resolveJsxtremeMarkdownLoader` 等）及 loader 查找目录；`getCacheFingerprint` 返回已解析框架编译包（包元数据与入口文件）的指纹，用于可选编译依赖升级时自动失效持久化与 HTML 缓存。

### `BatfishWebpackContract`

延迟加载 Rspack 配置与编译服务（`batfishWebpack`）契约：`createClientConfig`、`createStaticConfig`、`compile` 与 `writeStats`。

### `BatfishStylesheetsContract`

CSS 编译与监听服务（`batfishStylesheets`）契约：`compile(config, outDir?, cache?)` 与 `watch(config, options)`。

### `BatfishAssetsContract`

非页面文件复制与监听服务（`batfishAssets`）契约：`copy(config)` 与 `watch(config, options)`。

### `BatfishHtmlContract`

HTML 渲染与构建后生成服务（`batfishHtml`）契约：`preloadBuild`、`preloadInlineCss`、`build`、`inlineCss` 与 `generateSitemap`。

### `BatfishServerContract`

端口检查与 HTTP 服务器（`batfishServer`）契约：`checkPort`（可选严格端口选项）、`startDevServer`、`stopDevServer`、`getPagesData`、`createStaticServer` 与 `closeServer`。

### `BatfishWatcherContract`

开发监听服务（`batfishWatcher`）契约：`watchWebpack`、`watchCss` 与 `watchNonPageFiles`（`options` 均可省略，服务默认通过 reporter 与 Cordis 事件上报）。

### `BatfishBabelrcContract`

写出 `.babelrc` 文件的服务（`batfishBabelrc`）契约：`write(options?)`。

### `BatfishCordisContext`

Batfish 运行时扩展后的完整 Cordis context，扩展 `Context`，包含 `batfishConfig`、`batfishFramework`、`batfishReporter`、`batfishWorkspace`、`batfishWebpack`、`batfishStylesheets`、`batfishAssets`、`batfishHtml`、`batfishServer`、`batfishWatcher` 与 `batfishBabelrc`。

### `BatfishApp`

`createApp` / `createBatfishApp` 的公共返回值：`ctx`（含所有内置服务的根 Cordis context）、`emitter`（兼容旧版 Node API 的 EventEmitter 门面）、`configService`、`ready`（服务、用户插件与命令插件就绪后 resolve 的 Promise）以及 `dispose()`。

### `BatfishCordisComponent`

公共选项类型中使用的 Cordis 插件组件别名：`Component`。

## CLI

解析后的 CLI 参数与 flags 类型。

### `BatfishCliFlags`

Batfish CLI 参数解析器生成的带类型 flags：`config?`、`verbose`、`stats`、`debug`、`host?`、`port?`、`strictPort?`、`open?`（`boolean | string`）、`target?`、`dir?`、`include?`、`browsers?`、`production?`、`clear?` 以及任意自定义 flag 索引签名。

### `BatfishParsedCliArgs`

解析 `process.argv` 风格参数的结果：`input` 为位置参数数组，`flags` 为按 camelCase 键名解析的 flags。

### `BatfishCliFlagDefinition`

描述受支持 CLI flag 的元数据：`type`（`'string' | 'number' | 'boolean'`）与 `alias?`（单字母别名）。
