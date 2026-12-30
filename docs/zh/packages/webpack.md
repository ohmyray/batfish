# @israyyo/batfish-webpack

Batfish 使用的 Rspack 运行时入口、loader、HTML 渲染辅助与公共浏览器模块。

## 安装

```bash
npm install @israyyo/batfish-webpack
```

## 职责

- 通过 `webpackRuntimePaths` 解析运行时入口路径，使 core 无需了解本包的构建布局即可构建客户端与静态渲染 Rspack 配置。
- 提供客户端与静态渲染入口模块、默认 404 页面与默认应用包装组件。
- 提供 EJS HTML 模板，以及复制到根包 `modules/` 目录的公共浏览器模块（`prefix-url`、`route-to`、`route-change-listeners`、`with-location`）。
- 暴露 `renderInlineJsScripts`，用于生产环境内联脚本渲染。

```ts
import { webpackRuntimePaths } from '@israyyo/batfish-webpack';

console.log(webpackRuntimePaths.staticRenderPagesPath);
```

## 源码结构

- `src/app/components` — 应用壳、默认 404 页面与默认应用包装组件。
- `src/app/routing` — 路由、页面切换与导航辅助。
- `src/entries` — 浏览器入口与静态渲染入口。
- `src/render` — HTML/静态渲染与内联脚本渲染辅助。
- `src/public` — 复制到根包 `modules/` 目录的公共浏览器模块，这些文件名属于公共 API。
- `src/templates` — EJS HTML 模板。
- `src/utils` — 浏览器入口辅助。
- `src/runtime-paths.ts` — 向 core 暴露的绝对运行时入口路径。

## 开发

在仓库根目录运行 `node ../../scripts/build.ts webpack` 构建本包。本包依赖先构建完成的 `@israyyo/batfish-types`。
