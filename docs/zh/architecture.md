# 架构

Batfish 是一个 TypeScript monorepo，按职责拆分为多个 workspace 包。对外发布的 `@israyyo/batfish` 仍是公共门面，而共享类型、Rspack 运行时层、核心 Node 运行时与 CLI 可以独立消费和演进。

## 包依赖图

```text
@israyyo/batfish-types
        ^          ^          ^
        |          |          |
        |   @israyyo/batfish-webpack
        |          ^          |
        |          |          |
        |   @israyyo/batfish-core
        |          ^     ^    |
        |          |     |    |
        |   @israyyo/batfish-cli
        |          ^     |    |
        |          |     |    |
      @israyyo/batfish (facade and CLI binary)
```

- `@israyyo/batfish-types` 不依赖其他 Batfish 包。
- `@israyyo/batfish-webpack` 只依赖 `@israyyo/batfish-types`。
- `@israyyo/batfish-core` 依赖 `@israyyo/batfish-types` 与 `@israyyo/batfish-webpack`。
- `@israyyo/batfish-cli` 依赖 `@israyyo/batfish-core` 与 `@israyyo/batfish-types`。
- `@israyyo/batfish` 重新导出核心 API、常量、枚举与 Rspack，并提供 `batfish` 可执行文件。

## 工作区布局

| 包                         | 路径                           | 职责                                                                                                                                                                             |
| -------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@israyyo/batfish-types`   | `packages/types`               | 枚举、常量、事件、配置/页面/服务/编译器/CLI 接口与类型别名。                                                                                                                      |
| `@israyyo/batfish-webpack` | `packages/webpack`             | Rspack 客户端与静态渲染入口、HTML 渲染、公共浏览器模块（`prefix-url`、`route-to`、`route-change-listeners`、`with-location`）以及运行时路径发现。                                |
| `@israyyo/batfish-core`    | `packages/core`                | 配置校验、Cordis 服务与命令插件、Rspack 配置构建器、样式表管线、开发服务器、静态构建管线与 Node API。                                                                             |
| `@israyyo/batfish-cli`     | `packages/cli`                 | 参数解析、命令延迟加载、进度输出、错误渲染与 CLI 文档生成。                                                                                                                       |
| `@israyyo/batfish`         | 仓库根目录（`src`、`bin`）     | 公共门面（`start`、`build`、`serveStatic`、`writeBabelrc`、`createApp`、常量、枚举、`rspack`）以及生成的 CLI shim。                                                               |

## 类型系统

`packages/types/src` 是公共类型的唯一事实来源：

- `enums.ts` 定义 `BatfishCommand`、`BatfishTarget`、`BatfishEvent`、`BatfishLifecycleEvent` 与 `BatfishErrorType`。
- `constants.ts` 导出冻结的运行时常量，以及兼容用的默认 `constants` 对象导出。
- `events.ts` 定义旧版 `EventEmitter` 与 Cordis 事件映射，以及进度快照。
- `config.ts` 定义 `BatfishConfigInput`（面向用户的选项）、`BatfishConfig`（带默认值的校验后选项）、插件钩子与 `BatfishAppOptions`。
- `pages.ts` 定义路由、页面数据、页面模块、context 与 HTML 渲染结构。
- `compiler.ts` 定义 Rspack 编译器统计与资源清单。
- `services.ts` 定义 Cordis 服务契约与 `BatfishApp`。
- `cli.ts` 定义解析后的 CLI 参数与定义。

Core 服务类实现 `services.ts` 中的契约。Cordis 类型扩展位于 `packages/types/src/services.ts`，将这些契约绑定到 `Context` 属性与带类型的生命周期事件。

所有枚举、常量、接口与类型别名的生成式 API 参考位于 [`docs/zh/api/types.md`](/zh/api/types/)。它由 `scripts/generate-docs.ts` 根据 TypeScript 源码生成。

## 源码结构

所有源码文件使用 kebab-case 文件名，每个模块职责清晰。内部包按层分组，让相关代码保持在一起，而不是堆积在扁平的 `src` 目录中。

```text
packages/core/src/
├── commands/          # start, build, serve-static, write-babelrc entry points
├── config/            # config validation, Babel/PostCSS/Rspack config helpers
├── webpack/           # Rspack config builders, loaders, static stubs
├── build/             # HTML generation, CSS inlining, sitemap, generated modules
├── server/            # dev server, port helpers, HTTP middleware
├── watch/             # CSS, context, and Rspack watchers
├── shared/            # constants, errors, logging, progress, shared helpers
└── cordis/            # Cordis plugins and service implementations

packages/webpack/src/
├── app/               # router, page transition, app components, wrapper
├── entries/           # browser and static-render Rspack entry modules
├── render/            # HTML/static rendering and inline script rendering
├── public/            # stable public browser modules (`@israyyo/batfish/modules/*`)
├── templates/         # EJS HTML template
└── runtime-paths.ts   # absolute runtime entry paths exposed to core
```

包根导入保持不变，`@israyyo/batfish-core` 也为其文档化的旧子路径（`start`、`build`、`serve-static`、`write-babelrc`、`batfish-log`、`progress`、`constants`、`get-loggable-error-message`、`render-pretty-error-stack`）保留明确的 export-map 条目，尽管编译后的文件现在位于 `dist` 下按层分组的目录中。

## 构建与声明文件

`npm run build` 按依赖顺序运行 `scripts/build.ts`：

1. Babel 将各包与根门面从 TypeScript/TSX 编译为 `dist` 中的 CommonJS（`babel.build.json`）。仅默认导出的模块会通过 `babel-plugin-add-module-exports` 扁平化，以保持现有 Node `require()` API。
2. TypeScript 7 使用各包的 `tsconfig.build.json`，将 `.d.ts` 声明输出到每个包的 `dist` 目录。
3. 将 `packages/cli/dist/bin-shim.js` 复制为可执行的 `bin/batfish.js`。
4. 将编译后的公共浏览器模块从 `packages/webpack/dist/public` 复制到根目录 `modules`，以兼容 `@israyyo/batfish/modules/*` 导入。
5. 将根门面编译为 `dist/index.js` 与 `dist/index.d.ts`。

`packages/types` 最先构建，这样下游声明构建可以通过 workspace 链接解析其输出的 `dist/index.d.ts`。

## 运行时编排

- `@israyyo/batfish-core` 为 `build`、`start`、`serve-static` 与 `write-babelrc` 提供 Cordis 命令插件。`createApp()` 根据静态 `inject` 元数据按依赖层组合服务与命令插件；`createCommandEmitter()` 将 Cordis 生命周期事件桥接到旧版 `EventEmitter` API，并把返回的 emitter 关联回其应用（`app`、`ctx`、`dispose`）。每个应用使用独立的根 `Context`，因此多站点或多测试可并发运行而不会共享服务或释放状态。
- 服务覆盖配置（`batfishConfig`）、日志（`batfishReporter`）、临时工作区（`batfishWorkspace`）、Rspack 编译（`batfishWebpack`）、样式表（`batfishStylesheets`）、生成页面与 context 模块（`batfishAssets`）、HTML 渲染（`batfishHtml`）、HTTP 服务器（`batfishServer`）、文件监听（`batfishWatcher`）以及 `.babelrc` 生成（`batfishBabelrc`）。服务通过 `ctx.effect()` 自行托管 watcher/server 清理，并通过 reporter 与 Cordis 事件通信（`batfish/reload`、`batfish/watch/first-compile`，以及 `batfish/webpack/client-config`、`batfish/css/before`、`batfish/html/before` 等阶段钩子）。
- `@israyyo/batfish-webpack` 拥有生成的 Rspack 配置所引用的运行时文件。Core 通过 `webpackRuntimePaths` 获取它们的绝对路径，因此无需硬编码 webpack 包的构建布局。
- `@israyyo/batfish-cli` 通过 `@israyyo/batfish-core` 的子路径导出延迟加载命令模块，以保持启动与 `--help` 速度。

## 开发流程

```bash
npm install
npm run lint
npm test
npm run build
npm run build-docs
```

修改公共类型或枚举时：

1. 在 `packages/types/src` 中更新源码并补充 JSDoc 注释。
2. 运行 `npm run build-docs` 重新生成 `docs/api/types.md`。
3. 运行 `npm run lint`、`npm test` 与 `npm run build`。
4. 保持四个 workspace 包与根门面的版本一致。

## 发布顺序

Workspace 包统一版本发布，并按依赖顺序执行：

```bash
npm publish -w @israyyo/batfish-types
npm publish -w @israyyo/batfish-webpack
npm publish -w @israyyo/batfish-core
npm publish -w @israyyo/batfish-cli
npm publish
```

根包依赖 workspace 包的确切版本，因此必须先发布依赖包，再发布根门面。
