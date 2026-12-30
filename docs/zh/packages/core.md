# @israyyo/batfish-core

Batfish 的核心 Node 运行时：配置校验、Cordis 服务与命令插件、Rspack 配置构建器、样式表编译、开发服务器、静态站点构建管线以及 Node API。

## 安装

大多数用户应安装门面包：

```bash
npm install @israyyo/batfish
```

核心包也可以直接使用，并提供了命令模块的子路径导出：

```ts
import batfish from '@israyyo/batfish-core';
import start from '@israyyo/batfish-core/start';
import build from '@israyyo/batfish-core/build';
import serveStatic from '@israyyo/batfish-core/serve-static';
import writeBabelrc from '@israyyo/batfish-core/write-babelrc';

const emitter = build({ production: true }, process.cwd());
emitter.on('done', () => console.log('Built'));
```

## 公共 API

- `createApp(options)` 创建包含 Batfish 服务与命令插件的 Cordis 应用。
- `createCommandEmitter(options)` 将命令暴露为事件发射器。
- `start`、`build`、`serveStatic` 与 `writeBabelrc` 运行对应命令。
- 子路径导出还包括 `batfish-log`、`progress`、`constants`、`get-loggable-error-message` 与 `render-pretty-error-stack`。

更多细节参见 [`docs/zh/node-api.md`](/zh/node-api/) 与 [`docs/zh/architecture.md`](/zh/architecture/)。

## 源码结构

- `src/commands` — `start`、`build`、`serve-static` 与 `write-babelrc` 入口。
- `src/config` — 配置校验、Babel/browserslist 辅助，以及样式表与 HTML 管线使用的 `postcss/` 插件。
- `src/cordis` — Cordis 组合入口，分为 `plugins/`、`services/` 与 `helpers/`。
- `src/build` — 静态构建管线，分为 `cache/`（构建状态、HTML 与客户端产物缓存）、`css/`（样式表编译与 CSS 内联）、`html/`（页面渲染与模板缓存融合）、`pages/`（页面发现、路由清单与生成模块）和 `output/`（sitemap、非页面文件、输出/临时目录清理）。
- `src/webpack` — `config/` 下的 Rspack 配置构建器、`cache/` 下的缓存指纹、`plugins/` 下的插件、loader、静态 stub，以及 `utils/` 下的编译与资源辅助。
- `src/server` — 开发服务器、端口辅助与 HTTP 中间件。
- `src/watch` — CSS、context 模块与 Rspack 的文件监听器，以及定向重载辅助。
- `src/shared` — 横切辅助工具，分为 `errors/`、`fs/`、`logging/`、`time/`、`utils/`，以及共享的 `constants.ts` 入口。

## 开发

在仓库根目录运行 `node ../../scripts/build.ts core`。本包依赖 `@israyyo/batfish-types` 与 `@israyyo/batfish-webpack`。
