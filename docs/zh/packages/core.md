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
- `src/config` — 配置校验以及 Babel/PostCSS 配置辅助函数。
- `src/webpack` — Rspack 配置构建器、loader 与静态 stub。
- `src/build` — HTML 生成、样式表编译、CSS 内联、sitemap 与生成模块的写入。
- `src/server` — 开发服务器、端口辅助与 HTTP 中间件。
- `src/watch` — CSS、context 模块与 Rspack 的文件监听器。
- `src/shared` — 常量、错误、日志、进度与横切辅助工具。
- `src/cordis` — Cordis 插件与运行时服务实现。

## 开发

在仓库根目录运行 `node ../../scripts/build.ts core`。本包依赖 `@israyyo/batfish-types` 与 `@israyyo/batfish-webpack`。
