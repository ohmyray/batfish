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
| `@israyyo/batfish-plugin-docs-api` | `packages/plugin-docs-api` | 根据源码 JSDoc 与 `docs/documentation.yml` 生成 Markdown API 参考页面的 Cordis 插件，同时导出供 CLI 校验使用的生成器辅助函数。                                                    |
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

API 参考页面由 `@israyyo/batfish-plugin-docs-api`（`packages/plugin-docs-api`） Cordis 服务插件根据源码中的 JSDoc 注释生成，并通过类似 mapboxgldocs 的目录配置 [`docs/documentation.yml`](../documentation.yml) 组织。`docs-site/batfish.config.mts` 通过 `plugins` 加载该插件，因此 `docs:build` 与 `docs:dev` 会在站点读取页面前生成文档；插件注入 `batfishConfig` 与 `batfishReporter`，通过 Cordis `Config` Schema 校验选项，并在每次生成后触发 `batfish/docs-api/generated` 事件。配套的 `docs-site-prepare` 插件订阅该事件并准备站点页面；开发态下文档服务会监听 `documentation.yml` 与列出的源码文件并自动重新生成。插件输出 `docs/api/types.md`、`docs/node-api.md` 与 `docs/batfish-modules.md`，`scripts/generate-docs.ts` 提供 `pnpm run build-docs` / `lint-docs` 的 CLI 包装，用于校验仓库中的生成结果是否为最新。

## 源码结构

所有源码文件使用 kebab-case 文件名，每个模块职责清晰。各包按功能域归类，较大的功能域再拆分为更窄的子目录，让相关代码保持在一起。

```text
packages/core/src/
├── commands/                  # start、build、serve-static、write-babelrc 入口
├── config/                    # 配置校验、Babel 配置、browsers
│   └── postcss/               # PostCSS 插件、HTML 过滤、URL 重写
├── cordis/                    # Cordis 组合入口
│   ├── plugins/               # 命令插件
│   ├── services/              # 运行时服务实现
│   └── helpers/               # 懒加载模块与 watcher 事件辅助
├── build/
│   ├── cache/                 # 构建状态、HTML 缓存、客户端产物缓存
│   ├── css/                   # 样式表编译与 CSS 内联
│   ├── html/                  # HTML 页面生成与模板缓存融合
│   ├── pages/                 # 页面发现、路由清单、生成模块
│   └── output/                # sitemap、非页面文件、输出/临时目录清理
├── server/                    # 开发服务器、端口辅助、HTTP 中间件
├── watch/                     # CSS、context、Rspack 监听与定向重载
├── webpack/
│   ├── config/                # Rspack base/client/static 配置构建器
│   ├── cache/                 # 持久化缓存指纹
│   ├── plugins/               # AssetsManifestPlugin
│   ├── loaders/               # md-tag 与 React Helmet PostCSS loader
│   ├── stubs/                 # 静态渲染 stub
│   └── utils/                 # 编译、统计与资源路径辅助
└── shared/
    ├── errors/                # 错误类型、包装与格式化
    ├── fs/                    # 文件系统、globbing、原子写入
    ├── logging/               # 日志与进度输出
    ├── time/                  # 任务计时辅助
    ├── utils/                 # URL、并发、哈希、front matter 辅助
    └── constants.ts           # 运行时常量

packages/webpack/src/
├── app/
│   ├── components/            # 应用壳、默认 404 页面、应用包装组件
│   └── routing/               # 路由、页面切换与导航辅助
├── entries/                   # 浏览器与静态渲染 Rspack 入口模块
├── render/                    # HTML/静态渲染与内联脚本渲染
├── public/                    # 稳定公共浏览器模块（`@israyyo/batfish/modules/*`）
├── templates/                 # EJS HTML 模板
├── utils/                     # 浏览器入口辅助
└── runtime-paths.ts           # 向 core 暴露的绝对运行时入口路径

test/
├── core/{build,commands,config,cordis,server,shared,watch,webpack}/
├── webpack/{app,public,render}/
├── cli/
├── docs-site/
├── fixtures/
└── test-util/
```

包根导入保持不变，`@israyyo/batfish-core` 也为其文档化的旧子路径（`start`、`build`、`serve-static`、`write-babelrc`、`batfish-log`、`progress`、`constants`、`get-loggable-error-message`、`render-pretty-error-stack`）保留明确的 export-map 条目，尽管编译后的文件现在位于 `dist` 下按层分组的目录中。

## 构建与声明文件

`pnpm run build` 按依赖顺序运行 `scripts/build.ts`：

1. Babel 将各包与根门面从 TypeScript/TSX 编译为 `dist` 中的原生 ESM（`babel.build.json` 设置 `modules: false`）。根包与各 workspace 的 `package.json` 声明 `"type": "module"`。源码中的相对导入保持无扩展名，构建阶段会为输出的 JavaScript 与 `.d.ts` 中的相对说明符统一补上 `.js`，以满足 Node.js ESM 解析要求，无需打包器。
2. TypeScript 7 使用各包的 `tsconfig.build.json`，将 `.d.ts` 声明输出到每个包的 `dist` 目录。
3. 将 `packages/cli/dist/bin-shim.js` 复制为可执行的 `bin/batfish.js`。
4. 将编译后的公共浏览器模块从 `packages/webpack/dist/public` 复制到根目录 `modules`，以兼容 `@israyyo/batfish/modules/*` 导入。
5. 将根门面编译为 `dist/index.js` 与 `dist/index.d.ts`。

生成的页面模块与数据模块同样输出为 ESM；静态渲染器通过 Rspack 的模块输出配置生成 `static-render-pages.mjs`，并使用带缓存破坏参数的动态 `import()` 加载。少量仍仅提供 CommonJS 的同步可选依赖继续通过 `createRequire(import.meta.url)` 延迟加载，以保留原有的按需加载行为。

`packages/types` 最先构建，这样下游声明构建可以通过 workspace 链接解析其输出的 `dist/index.d.ts`。

## 运行时编排

- `@israyyo/batfish-core` 为 `build`、`start`、`serve-static` 与 `write-babelrc` 提供 Cordis 命令插件。`createApp()` 根据静态 `inject` 元数据按依赖层组合服务与配置/选项插件，并通过 `batfishPlugins` 服务挂载用户插件与命令插件，由 Cordis fiber 托管它们的激活与清理；`createCommandEmitter()` 将 Cordis 生命周期事件桥接到旧版 `EventEmitter` API，并把返回的 emitter 关联回其应用（`app`、`ctx`、`dispose`）。每个应用使用独立的根 `Context`，因此多站点或多测试可并发运行而不会共享服务或释放状态。
- 服务覆盖配置（`batfishConfig`）、插件生命周期（`batfishPlugins`）、日志（`batfishReporter`）、临时工作区（`batfishWorkspace`）、Rspack 编译（`batfishWebpack`）、样式表（`batfishStylesheets`）、生成页面与 context 模块（`batfishAssets`）、HTML 渲染（`batfishHtml`）、HTTP 服务器（`batfishServer`）、文件监听（`batfishWatcher`）以及 `.babelrc` 生成（`batfishBabelrc`）。`batfishPlugins` 提供 `use`、`list`、`get`、`update`、`restart` 与 `dispose`，并触发带实时 fiber 状态描述符的 `batfish/plugins/change` 事件。插件与服务可声明 Cordis `Config` Standard Schema 校验，Cordis 会在激活前校验配置。服务通过 `ctx.effect()` 自行托管 watcher/server 清理，并通过 reporter 与 Cordis 事件通信（`batfish/reload`、`batfish/watch/first-compile`，以及 `batfish/webpack/client-config`、`batfish/css/before`、`batfish/html/before` 等阶段钩子）。
- `@israyyo/batfish-webpack` 拥有生成的 Rspack 配置所引用的运行时文件。Core 通过 `webpackRuntimePaths` 获取它们的绝对路径，因此无需硬编码 webpack 包的构建布局。
- `@israyyo/batfish-cli` 以原生 ESM 运行，使用动态 `import()` 加载配置文件，并通过 `@israyyo/batfish-core` 的子路径导出延迟加载命令模块，以保持启动与 `--help` 速度。

## 开发流程

```bash
pnpm install
pnpm run lint
pnpm test
pnpm run build
pnpm run build-docs
```

修改公共类型或枚举时：

1. 在 `packages/types/src` 中更新源码并补充 JSDoc 注释。
2. 运行 `pnpm run build-docs` 重新生成 `docs/api/types.md`。
3. 运行 `pnpm run lint`、`pnpm test` 与 `pnpm run build`。
4. 保持五个 workspace 包与根门面的版本一致。

## 发布顺序

Workspace 包统一版本发布，并按依赖顺序执行：

```bash
pnpm --filter @israyyo/batfish-types publish
pnpm --filter @israyyo/batfish-webpack publish
pnpm --filter @israyyo/batfish-plugin-docs-api publish
pnpm --filter @israyyo/batfish-core publish
pnpm --filter @israyyo/batfish-cli publish
pnpm publish
```

根包依赖 workspace 包的确切版本，因此必须先发布依赖包，再发布根门面。

## 自动发布

推送版本标签后，`Release` GitHub Actions 工作流（`.github/workflows/release.yml`）会自动发布：

```bash
# 先更新所有包版本与 CHANGELOG.md
git tag v3.0.0
git push origin v3.0.0
```

工作流会校验标签与根包版本一致，运行测试与构建，按依赖顺序将六个包发布到 npm，并创建 GitHub Release。需要在 GitHub Actions 的仓库 Secret 中配置 `NPM_TOKEN`，该 npm token 需拥有 `@israyyo` 范围的发布权限。
