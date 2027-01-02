# 配置

使用 Batfish CLI 时，需要创建一个 TypeScript 配置模块，默认导出一个返回配置对象的函数。

```ts
import type { SiteConfigInput } from '@israyyo/batfish';

export default function config(): SiteConfigInput {
  return {
    base: '/my-site/',
    origin: 'https://example.com'
  };
}
```

（这种格式与 Rspack 的配置方式一致，可以提供充分的灵活性与扩展性。）

选项命名参考 VitePress、Vite 与 Rspack 的惯例：路径和常用开关使用简短顶层名称（`base`、`origin`、`srcDir`、`outDir`、`cacheDir`、`assetsDir`、`browsers`、`devBrowsers`、`markdown`、`inlineCss`），相关选项按 `router`、`pages`、`devtool`、`webpack`、`babel` 与 `postcss` 命名空间分组（例如 `router.prefetch`、`pages.include`、`devtool.production`、`webpack.loaders` 与 `babel.plugins`）。

TypeScript 配置文件需要 Node.js 22.18+，它默认启用原生类型剥离来加载 `.ts` 与 `.mts` 模块。
Node.js 20.19+ 也支持导出一个函数的 JavaScript 模块（CommonJS `module.exports` 或 ESM `export default`）。

默认情况下，Batfish CLI 会在当前工作目录依次查找 `batfish.config.js`、`batfish.config.ts`、`batfish.config.mts`、`batfish.config.mjs`、`batfish.config.cjs`。
也可以通过 `--config` / `-c` 指定其他位置。

**下文的“项目目录”指**：

- 如果提供了配置模块，则是配置模块所在目录；
- 如果未提供配置模块，则是当前工作目录。

## 基础选项

### base

类型：`string`。
默认值：`'/'`。

**通常都应该设置这一项。**

站点部署域名下基础目录的根相对路径。
用于 `prefixUrl` 与 `prefixUrl.absolute`（参见[“为 URL 加前缀”]）。

### origin

类型：`string`。

**通常都应该设置这一项。**

站点部署的源（origin）。

_使用 `prefixUrl.absolute` 时必填_（参见[“为 URL 加前缀”]）。

_需要生成 sitemap 时也必填_（参见 [`sitemap`] 选项）。

### assetsDir

类型：`string`。
默认值：`'assets'`

静态构建时 Batfish 资源存放的默认目录（即 `npm run build`）。

### appWrapper

类型：`string`。

导出 React 组件模块的绝对路径，该组件会包裹你的 React 应用。
组件必须是模块的默认导出（`export default YourWrapperComponent`）。

该组件只会挂载一次，包裹 Batfish 的 `Router` 组件，而 `Router` 再包裹页面。

### framework

类型：`'react' | 'vue'`。
默认值：`'react'`。

选择渲染框架。设置为 `framework: 'vue'` 后，Batfish 会编译 Vue 单文件组件，使用 Vue
渲染 Markdown 页面（通过 `markdown.wrapper` 指定 Vue 布局）、输出 Vue SSR HTML，
并在浏览器端用 Vue hydration。`srcDir` 下的 `.vue` 文件会被识别为页面，front matter
写在文件开头的 HTML 注释中：

```vue
<!--
---
title: Vue 页面
---
-->
<script setup>
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';
import { useBatfishHead } from '@israyyo/batfish/modules/vue-head';

useBatfishHead(() => ({ title: 'Vue 页面' }));
</script>

<template>
  <main>Hello from Vue</main>
</template>
```

Vue 模式同样支持 `.tsx` 与 `.jsx` 页面和组件，由 `@vue/babel-plugin-jsx` 编译为
Vue JSX。它们的 front matter 写在文件开头的块注释中：

```tsx
/*---
title: TSX 页面
---*/
import { defineComponent, ref } from 'vue';
import { useBatfishHead } from '@israyyo/batfish/modules/vue-head';

export default defineComponent({
  setup() {
    useBatfishHead(() => ({ title: 'TSX 页面' }));
    const count = ref(0);
    return () => (
      <button type="button" onClick={() => count.value++}>
        Count: {count.value}
      </button>
    );
  }
});
```

Vue 框架模式下，`.js`、`.jsx`、`.ts`、`.tsx` 模块以及 SFC 脚本块均通过 Babel 和
Vue JSX 插件编译，支持组件插槽、`v-show`、`v-model` 等 Vue JSX 特性；它们同样使用
Vue SSR 渲染、在浏览器中 hydrate 响应式状态，并像 `.vue` 页面一样参与客户端导航。
Batfish 在编译时去除 TypeScript 类型，不会单独运行类型检查器。Vue 脚手架自带配置了
`"jsx": "preserve"` 与 `"jsxImportSource": "vue"` 的 `tsconfig.json`，并提供
`src/env.d.ts` 声明 `.vue` 与资源导入；在项目中沿用这些设置即可获得编辑器类型检查。

Vue 项目需要安装 `vue`、`@vue/server-renderer`、`rspack-vue-loader`、
`@vue/compiler-sfc`、`vue-style-loader`、`css-loader`、`@vue/babel-plugin-jsx` 与
`markdown-it`；Vue 脚手架已内置这些依赖。React 站点不需要安装任何 Vue 包。框架专属的
编译依赖都是 Batfish 的可选 peer 依赖，会按项目按需解析；缺少依赖时会提示准确的安装
命令。Batfish 优先使用 `rspack-vue-loader`，仅在项目只安装了旧版 `vue-loader` 时回退
到它。Vue 模式下 `pageCss` 不用于 SFC 样式，组件的 `<style>` 块由
`rspack-vue-loader`（或回退的 `vue-loader`）编译。
生产构建会将这些样式（包括 scoped 样式）提取到站点样式表（`batfish-styles`）中，
因此服务端渲染的标记在 JavaScript 加载前以及禁用 JavaScript 时也能获得样式；
开发构建仍由浏览器包注入，修改组件样式会原地更新。共享的全局样式仍可放在
`src/styles.css` 等 `styles` 文件中。

开发模式下，当项目使用 React 16.9 及以上版本并安装了可选的
`@rspack/plugin-react-refresh` 与 `react-refresh` 包时，`batfish start` 会启用
React Fast Refresh（React 脚手架已内置这两个依赖；也可运行
`npm install -D @rspack/plugin-react-refresh react-refresh`）。在标准模式与 SPA
模式下修改 React 页面或组件都会原地更新，并保留组件本地 state。与其他场景的
React Fast Refresh 一样，刷新后 effect 会重新执行，导出非组件值的模块也可能触发
更大范围的边界刷新。未安装这两个可选依赖时，React HMR 仍会原地更新而不整页刷新，
但可能重新挂载被修改的组件并重置其 state。

Vue 开发构建中，使用 `rspack-vue-loader` 时修改模板或样式会原地更新组件，保留组件
本地 state 与 DOM 节点；修改组件脚本则遵循 Vue 标准热更新语义，会重新加载该组件并
重置其本地 state。只安装了旧版 `vue-loader` 的项目仍可继续构建，但模板热更新可能重新
挂载组件并重置 state，建议迁移到 `rspack-vue-loader`。

`batfish start` 的开发客户端构建会使用 Rspack 的 Rust 原生文件监听器
（`experiments.nativeWatcher`），降低从编辑到页面更新的延迟。如果特殊文件系统环境
需要关闭原生监听器，可在 `webpack.clientTransform` 中设置
`config.experiments.nativeWatcher = false`；生产构建不受影响。

客户端路由切换移除原先聚焦的链接后，Vue 运行时会把焦点移到 `#main-content`，或页面
的 `main` / `[role="main"]` 地标，同时保持当前滚动位置。这样键盘用户会直接进入新页面，
而不是重新从跳过导航链接开始；如果该地标不可聚焦，运行时会为其补上 `tabindex="-1"`。

`useBatfishHead` 可以在页面组件或布局组件中调用。两者同时调用时，页面组件优先，
因此布局可以提供默认的标题与元数据，由具体页面覆盖。

Vue 单文件组件可以使用 TypeScript（`<script setup lang="ts">` 或 `<script lang="ts">`）。
Batfish 在编译时去除类型，不会单独运行类型检查器。生成的 Vue 脚手架还会把 `svg`
加入 `assetsInclude`，以便在 SFC 中导入 SVG 文件；参见 [`assetsInclude`](#assetsinclude)，
并同时包含 `.vue` 与 `.tsx` 示例页面。

### vue.islands

类型：`{ islands?: boolean }`。
默认值：`{ islands: false }`。

允许 React 站点嵌入 Vue 单文件组件岛屿。设置 `vue.islands: true` 后，Batfish 会
在保留 React 作为页面渲染器的同时启用 `.vue` 文件编译，并暴露
`@israyyo/batfish/modules/vue-island` 的 `VueIsland`：

```tsx
import { VueIsland } from '@israyyo/batfish/modules/vue-island';
import Counter from './counter.vue';

export default function Home() {
  return <VueIsland component={Counter} props={{ initialCount: 3 }} />;
}
```

Vue 岛屿会在静态构建时通过 Vue SSR 渲染，初始 HTML 直接包含在生成的页面中，无需等待
JavaScript 加载即可显示。生产构建还会把 `.vue` 组件的 `<style>` 块提取到站点样式表，
因此服务端渲染的岛屿在 hydration 前以及禁用 JavaScript 时也具有完整样式。客户端会
hydration 已渲染的标记，并在后续 React 属性更新时同步到已挂载的 Vue 组件而不重新挂载。
项目需要安装 `vue`、`@vue/server-renderer`、`rspack-vue-loader`（或旧版
`vue-loader`）、`@vue/compiler-sfc`、`vue-style-loader` 与 `css-loader`。

### styles

类型：`Array<string>`。

指向要包含在站点中的样式表的 **URL、文件名或 glob** 数组。

如果条目是 URL，必须以 `http(s)` 开头并且可公开访问，以便 Batfish 下载并纳入 CSS 优化。
如果使用文件名与 glob，请提供绝对路径。

_如果需要控制样式表顺序，请避免使用 glob。_
Batfish 无法保证 glob 匹配文件的拼接顺序。

样式表中引用的 `url()` 会被哈希并复制到 Batfish 的 [`outDir`]。

### browsers

类型：`Array<string>`。
默认值：`['> 5%', 'last 2 versions']`。

用于指定需要支持的浏览器的 [Browserslist](https://github.com/ai/browsers) 值。

该选项用于通过 [Autoprefixer] 处理 CSS，并决定 [@babel/preset-env] 应用哪些 Babel 转换。

**该选项决定生产构建（`batfish build`）的浏览器支持范围。
开发期间（`batfish start`）会被 [`devBrowsers`] 覆盖**（除非 `devBrowsers` 设为 `false`）。

### devBrowsers

类型：`Array<string> | false`。
默认值：`['Edge >= 88', 'Firefox >= 85', 'Chrome >= 88', 'Safari >= 14', 'iOS >= 14.4']`。

指定*开发构建*（`batfish start`）支持浏览器的 [Browserslist](https://github.com/ai/browsers) 值。
如果设为 `false`，生产与开发构建都使用 [`browsers`]。

该选项用于通过 [Autoprefixer] 处理 CSS，并决定 [@babel/preset-env] 应用哪些 Babel 转换。

**该选项只影响开发构建（`batfish start`）。
生产构建（`batfish build`）使用 [`browsers`]。**

也可以通过 CLI 的 `--browsers` 参数覆盖该值。
例如，如果大部分时间都在 Chrome 60+ 中开发，可以运行 `batfish start --browsers "Chrome >= 60"`，大幅减少 Babel 需要做的转换。
需要检查生产环境支持的所有浏览器时，可以运行 `batfish start --browsers false`。

### srcDir

类型：`string`。
默认值：项目目录 + `src/pages/`。

页面目录的绝对路径。

### outDir

类型：`string`。
默认值：项目目录 + `_batfish_site/`。

站点文件输出目录的绝对路径。
**建议将该目录加入 `.gitignore`。**

### cacheDir

类型：`string`。
默认值：项目目录 + `node_modules/.cache/batfish`。

Batfish 写入临时文件的目录绝对路径。
必须位于项目目录内。
**建议将该目录加入 `.gitignore`。**

当 `outDir` 使用默认值时，`batfish start` 会把开发输出写入缓存目录下的 `dev/` 子目录（`cacheDir` 为默认值时即 `node_modules/.cache/batfish/dev/site`）。当 `cacheDir` 也使用默认值时，开发缓存位于 `node_modules/.cache/batfish/dev/cache`。这样可以在开发服务器运行时，在同一项目中执行 `batfish build` 生成生产构建。显式配置的路径会按配置使用。

## 环境变量文件

Batfish 会在求值配置模块和启动任何 CLI 命令之前，从项目目录加载 `.env` 文件。进程中已经设置的环境变量优先于环境变量文件中的值。

环境变量文件按以下顺序加载，后面的文件会覆盖前面的同名变量：

1. `.env`
2. `.env.<mode>`
3. `.env.local`
4. `.env.<mode>.local`

其中 `<mode>` 在 `batfish start` 时为 `development`，在其他命令下为 `production`。

配置模块和构建代码都可以通过 `process.env` 读取这些值。运行 `batfish start` 时，CLI 会监听这些文件：修改、新增或删除文件后会自动使用新环境重启开发服务器（例如修改 `.env` 中的 `DEPLOY_ENV`），并复用持久化缓存。环境变量文件的有效值也会计入增量构建状态、HTML 页面缓存和 Rspack 持久化缓存指纹，因此即使环境变量是在 `data` selector 或插件等函数闭包中读取，修改 `.env` 后生产增量构建也会失效并重新生成对应页面与产物。如果某个环境变量文件解析失败，当前开发服务器会继续运行，修复文件后会自动重启。建议将 `.env.local`、`.env.*.local` 以及包含密钥的环境变量文件加入 `.gitignore`。

## 进阶选项

### data

类型：`{ [string]: (Object) => any }`。

由 selector 函数组成的对象，用于在数据注入页面之前进行选择和处理。
键为 selector 名称，值为接收构建期数据对象并返回可 JSON 序列化值的函数。

参数对象包含以下属性：

- `pages`：页面对象数组。
  每个页面对象包含：
  - `path`：页面 URL 路径。
  - `filePath`：页面文件的绝对路径。
  - `frontMatter`：页面文件解析后的 front matter。

`data` 的返回值*必须可序列化为 JSON*。
组件或页面可以通过从 `@israyyo/batfish/data/*` 导入模块来使用这些值。
参见[“注入数据”]。

### vendor

类型：`Array<string>`。

需要加入 vendor bundle 的 npm 模块标识符。
vendor bundle 用于集中打包变化相对较少的依赖，因此可以比其他 bundle 缓存更久。

客户端路由行为按 `router` 分组。每个字段都是可选的，默认值均为 `true`；将 [`spa`] 设为 `true` 会同时关闭它们。

### router.links

类型：`boolean`。
默认值 `true`。

默认情况下，链接会被劫持（通过 [link-hijacker]）并与站点路由比对。
如果链接指向某个路由，则执行客户端切换，而不进行普通页面加载。
可以通过给链接本身或任意后代元素添加 `data-batfish-no-hijack` 阻止该行为。

如果希望完全禁用链接劫持并自行处理，可将该选项设为 `false`。

遇到链接劫持问题或不需要它时可使用此选项。
如果单页应用完全自行处理路由（例如使用 React Router），应将 [`spa`] 设为 `true`，它除了其他行为外也会关闭链接劫持。

### router.prefetch

类型：`boolean`。
默认值 `true`。

启用链接劫持与客户端路由时，Batfish 会在访客悬停、聚焦或触摸内部链接时，提前预取该页面的异步 chunk。
这会让后续路由切换几乎瞬时完成，而无需一开始下载所有页面。

带有 `data-batfish-no-hijack` 的链接、外链、下载链接、新标签页链接以及仅片段链接会被忽略。
将该项设为 `false` 可完全关闭基于意图的预取。

### router.progress

类型：`boolean`。
默认值 `true`。

客户端路由切换正在加载页面 chunk 时，在视口顶部显示一条细进度条。
进度条会短暂延迟再出现，因此预取或瞬时切换不会闪烁；新页面就绪后进度条渐隐。

默认使用蓝紫渐变。可在 `:root`（或任意祖先元素）上覆盖 `--batfish-route-progress-color` CSS 自定义属性以匹配品牌。
将该项设为 `false` 可关闭。

### router.scrollRestoration

类型：`boolean`。
默认值 `true`。

默认情况下，客户端浏览器导航期间的滚动状态恢复由 Batfish 管理（通过 [scroll-restorer]）。

如果希望关闭 Batfish 的滚动恢复并自行处理或忽略它，可将该选项设为 `false`。

遇到滚动恢复问题或不需要它时可使用此选项。
如果单页应用完全自行处理路由与滚动管理（例如使用 React Router），应将 [`spa`] 设为 `true`，它也会关闭滚动恢复。

### spa

类型：`boolean`。
默认值：`false`。

**🚨 该选项已废弃，请使用 [Underreact](https://github.com/ohmyray/underreact/)。**

**如果不需要多个 Batfish 页面，也就不需要 Batfish 路由，请将该选项设为 `true`。**

设为 `true` 后应用进入 SPA 模式（单页应用）：Batfish 期望应用只有一个 Batfish 页面（落地页），路由由应用自行处理。
此时会发生：

- 禁用链接劫持（等同于将 [`router.links`] 设为 `false`）。
- 禁用滚动恢复（等同于将 [`router.scrollRestoration`] 设为 `false`）。
- Batfish 的 `Router` 不会渲染进应用，bundle 会略小一些。
- 依赖路由的 [Batfish 模块](/zh/batfish-modules/)（例如 `routeTo` 与 `routeChangeListeners`）不可用。
- 落地页 chunk 会合并进主应用 chunk，而不是分离异步加载。
- 落地页自动允许内部路由（等同于 front matter 设置 `internalRouting: true`）。
  参见[“页面内路由”]。
- 在 SPA 模式下，可以使用 [`webpack.static.ignore`] 减少静态 HTML 构建时需要解析的模块数量，从而缩短构建时间。例如，如果加载动画会遮挡大部分页面直到 HTTP 数据返回，可以把所有会替换加载动画的内容放到单独组件中，并在静态构建时忽略该组件。这样 Rspack 就不会解析该组件及其全部依赖——如果该组件包含客户端路由定义并导入每个路由的组件，这些依赖甚至可能包含你的全部代码。

实现方式大致如下：

```tsx
import React, { useEffect, useState } from 'react';
import PageShell from '../component/page-shell';
import Spinner from '../component/spinner';

export default function HtmlPage() {
  const [App, setApp] = useState<React.ComponentType | null>(null);

  useEffect(() => {
    // "eager" mode means that in the client-side bundling this import
    // will not create a new async chunk: the code will be included in
    // the main bundle, saving an HTTP request.
    import(/* webpackMode: "eager" */ '../app').then((appModule) => {
      setApp(() => appModule.default);
    });
  }, []);

  return <PageShell>{App ? <App /> : <Spinner />}</PageShell>;
}
```

并在 `batfish.config.ts` 中使用 [`webpack.static.ignore`]，让 `'../app'` 模块在静态 HTML 构建期间不被解析：

```ts
import path from 'node:path';
import type { SiteConfigInput } from '@israyyo/batfish';

export default function config(): SiteConfigInput {
  return {
    webpack: {
      static: {
        ignore: [path.join(import.meta.dirname, 'src/app')]
      }
    }
  };
}
```

### webpack.loaders

类型：`Array<Object>`。

在两次 Rspack 构建（客户端打包与 HTML 生成）期间传给 Rspack 的额外 loader 配置。
每个对象都应是 [Rspack Rule](https://webpack.js.org/configuration/module/#rule)。

**警告：** 可能需要从 [`assetsInclude`](#assetsinclude) 中移除新 loader 所处理文件的扩展名。

### webpack.plugins

类型：`Array<Object>`。

传给 Rspack 的额外插件配置，这些插件会同时加入客户端打包与静态 HTML 渲染任务。

对于 `rspack` 模块本身暴露的插件（例如 `rspack.DefinePlugin`），**应使用 Batfish 提供的 Rspack 版本，而不是自行安装。**
这可以避免版本不兼容。
**Batfish 包的导出通过 `rspack` 属性暴露其使用的 Rspack 版本。**

例如，在 `batfish.config.ts` 中使用 `DefinePlugin`：

```ts
import batfish from '@israyyo/batfish';
import type { SiteConfigInput } from '@israyyo/batfish';

export default function config(): SiteConfigInput {
  return {
    webpack: {
      plugins: [
        new batfish.rspack.DefinePlugin({
          __APP_VERSION__: JSON.stringify('1.0.0')
        })
      ]
    }
  };
}
```

### plugins

类型：`Array<CordisPlugin>`。

在 Batfish 命令运行前加载的 Cordis 插件数组。
Batfish 本身由 Cordis 服务与命令插件组成，因此这些插件可以使用相同的生命周期、依赖注入与事件机制。

每个条目都可以是 Cordis 组件（函数、类或带 `apply` 方法的对象），或带 `plugin`、`config` 属性的对象：

```ts
import type { SiteConfigInput } from '@israyyo/batfish';

export default function config(): SiteConfigInput {
  return {
    plugins: [
      {
        plugin: {
          name: 'my-plugin',
          inject: ['batfishConfig', 'batfishReporter'],
          apply(ctx) {
            ctx.on('batfish/build/before', (buildConfig) => {
              ctx.batfishReporter.notify(`Building ${buildConfig.outDir}`);
            });
          }
        }
      }
    ]
  };
}
```

内置服务通过 Cordis context 暴露为 `batfishConfig`、`batfishPlugins`、`batfishReporter`、`batfishWorkspace`、`batfishWebpack`、`batfishStylesheets`、`batfishAssets`、`batfishHtml`、`batfishServer`、`batfishWatcher` 与 `batfishBabelrc`。
服务通过静态 `inject` 声明依赖，并在自身托管资源清理 effect，因此插件只需注入所需服务，无需负责 watcher/server 的释放。
组件或 `Service` 类还可以用 `static Config` 声明 Standard Schema V1 配置校验，Cordis 会在激活前校验并规范化选项。
`ctx.batfishPlugins` 通过 Cordis fiber 跟踪每个已挂载插件，可通过 `use()`、`list()`、`get(id)`、`update(id, config)`、`restart(id)` 与 `dispose(id)` 以编程方式管理插件生命周期，并监听 `batfish/plugins/change` 获取带实时 fiber 状态的插件描述符。
构建生命周期事件包括 `batfish/build/before` 与 `batfish/build/after`；开发启动还会触发 `batfish/start/ready`、`batfish/watch/first-compile` 与 `batfish/reload`。
插件还可以订阅 `batfish/webpack/client-config`、`batfish/webpack/static-config`、`batfish/css/before`、`batfish/css/after`、`batfish/html/before`、`batfish/html/after`，用于观察或修改各阶段输入与输出。

`@israyyo/batfish-plugin-docs-api`（本仓库文档站正在使用）是一个实际示例：它注册为 Cordis `Service` `batfishDocsApi`，注入 `batfishConfig` 与 `batfishReporter`，通过 `Config` Standard Schema 校验选项，在命令运行前根据源码 JSDoc 生成 API 参考页面，并在每次生成后触发 `batfish/docs-api/generated`。配套的 `docs-site-prepare` 插件订阅该事件，文档服务则在 `batfish start` 期间通过 `Service.init` 返回的清理函数托管文件监听。

### webpack.static.stubComponents

类型：`Array<string>`。

静态 Rspack 构建期间需要 stub 的 React 组件模块绝对路径数组。
这些文件被 `import` 时，会得到一个只渲染 `null` 的简单 React 组件：

```ts
export default function StubbedComponent() {
  return null;
}
```

如果应用很简单且完全不在意初始渲染内容，可以使用该选项——例如 create-react-app 风格应用，静态 HTML 没有实际内容，只等待 JS 下载执行。

根据使用方式，可能需要将 [`inlineCss`] 设为 `false`，避免未样式化内容闪烁。

更多信息参见[“单页应用的极简构建”]。

### webpack.static.ignore

类型：[Rspack `Condition`]。

匹配该描述的模块会在静态 Rspack 构建期间被忽略（通过 [ignore-loader](https://github.com/cherrry/ignore-loader)）。
**任何无法在 Node 中执行的依赖（例如引用 `window` 或 `document`）都应通过该选项排除。**
可能还需要采取其他预防措施。
但大多数情况下，它能帮助你在不破坏静态构建的前提下使用浏览器专用库。

### inlineCss

类型：`boolean`。
默认值：`true`。

默认情况下，Batfish 会读取渲染后的 HTML，内联页面需要的 CSS，并将其余 CSS 延迟到 `DOMContentLoaded` 事件之后加载，以免阻塞页面渲染。

通常这正是所需行为，让用户获得尽可能快的首屏渲染。
但是，如果使用了 [`webpack.static.stubComponents`]、[`webpack.static.ignore`] 或其他方式减少生成的 HTML 内容——导致静态 HTML 不包含首屏渲染所需的全部内容（参见[“单页应用的极简构建”]）——那么内联 CSS 无法覆盖全部需求。
当 JS 下载执行并渲染真实应用时，可能会出现未样式化内容闪烁，直到被延迟的完整 CSS 下载完成。

此时可设置 `inlineCss: false` 关闭优化。
Batfish 不再把 CSS 内联进 HTML（也会加快构建），也不会延迟完整样式表加载，而是把完整样式表作为 `<link>` 添加到 HTML 的 `<head>` 中。

### babel.plugins

类型：`Array<string>`。默认值：`[]`。

在两次 Rspack 构建（客户端打包与 HTML 生成）期间传给 Babel 的额外插件。
**应对插件使用 `require.resolve()`。**
否则 Babel 可能会在错误位置查找 npm 包。

默认情况下 Batfish 在 React 模式下使用 Rspack 内置 SWC loader 转换页面；当自定义 `babel.plugins`、`babel.presets` 或 `babel.presetEnv` 中的任意一项时，会自动改用 Babel。Vue 框架模式下，`.js`/`.jsx`/`.ts`/`.tsx` 文件与 SFC 脚本始终通过 Babel 和 Vue JSX 插件编译。JS/TS 页面中的 `md` 标签模板仍会自动编译。

_（之前推荐 `require` 插件的做法已废弃，应使用 `require.resolve`。）_

例如，在 ESM/TypeScript 配置中：

```ts
import { createRequire } from 'node:module';
import type { SiteConfigInput } from '@israyyo/batfish';

const require = createRequire(import.meta.url);

export default function config(): SiteConfigInput {
  return {
    babel: {
      plugins: [require.resolve('babel-plugin-transform-fancy-syntax')]
    }
  };
}
```

提供的插件会追加到以下默认插件之后：

- 始终启用
  - [@babel/plugin-syntax-dynamic-import](https://babeljs.io/docs/plugins/syntax-dynamic-import/)
  - [@babel/plugin-proposal-class-properties](https://babeljs.io/docs/plugins/transform-class-properties/)
  - [@babel/plugin-proposal-object-rest-spread](https://babeljs.io/docs/plugins/transform-object-rest-spread/)
  - [@mapbox/babel-plugin-transform-jsxtreme-markdown](https://github.com/ohmyray/jsxtreme-markdown/tree/master/packages/babel-plugin-transform-jsxtreme-markdown)：参见 [`markdown`]。
- 仅开发环境
  - [@babel/plugin-transform-react-jsx-source](https://github.com/babel/babel/tree/master/packages/@babel/plugin-transform-react-jsx-source)
  - [@babel/plugin-transform-react-jsx-self](https://github.com/babel/babel/tree/master/packages/@babel/plugin-transform-react-jsx-self)
- 仅生产环境
  - [babel-plugin-transform-react-remove-prop-types](https://github.com/oliviertassinari/babel-plugin-transform-react-remove-prop-types)

### babel.presets

类型：`Array<string>`。默认值：`[]`。

在两次 Rspack 构建期间传给 Babel 的额外 preset。
**应对 preset 使用 `require.resolve()`。**
否则 Babel 可能会在错误位置查找 npm 包。

_（之前推荐 `require` preset 的做法已废弃，应使用 `require.resolve`。）_

例如：

```ts
import { createRequire } from 'node:module';
import type { SiteConfigInput } from '@israyyo/batfish';

const require = createRequire(import.meta.url);

export default function config(): SiteConfigInput {
  return {
    babel: {
      presets: [require.resolve('babel-preset-magic')]
    }
  };
}
```

[@babel/preset-react] 与 [@babel/preset-env] 两个 preset 会自动应用。
可以通过 [`babel.presetEnv`] 向 [@babel/preset-env] 传递选项。

### babel.presetEnv

类型：`Object`。[@babel/preset-env] 的选项。

始终使用 [@babel/preset-env]。
默认接收以下选项：

- `useBuiltIns` 为 `entry`，`corejs: 3`。
- `target.browsers` 为 [`browsers`] 或 [`devBrowsers`] 的值（可阅读对应选项了解各自使用时机）。
- `modules` 为 `false`。

可以通过该选项传入其他 [@babel/preset-env 选项](https://babeljs.io/docs/plugins/preset-env/#options) 进一步定制构建。
传入的对象会与默认值合并——只有明确覆盖时默认值才会改变。
在这里提供选项也会在 React 模式下把 JS/TS 页面转换从 SWC 切换为 Babel，以保留自定义 preset-env 行为。

### babel.exclude

类型：[Rspack `Condition`]。
默认值：`/[/\\\\]node_modules[/\\\\]/`（用于排除所有嵌套 `node_modules` 的正则表达式）。

默认情况下，npm 安装的所有包都会被排除在 Babel 编译之外（参见 [`babel.exclude`]）。
如需修改（例如排除更多文件），请提供有效的 [Rspack `Condition`]。

请确保条件仍能排除大部分 `node_modules`，否则构建速度可能显著下降。

### babel.include

类型：`Array<string | Condition>`。
默认值：`[]`。

默认情况下，npm 安装的所有包都会被排除在 Babel 编译之外（参见 [`babel.exclude`]）。
但如果使用的库包含 ES2015+ 语法却没有在发布前编译（例如部分 [promise-fun](https://github.com/sindresorhus/promise-fun) 模块），就需要让该模块经过 Babel。
这就是本选项的用途。

最简单的用法是把 npm 包名作为字符串传入。

如果有更复杂需求，也可以传入任意有效的 [Rspack `Condition`]。
所有条件都会与 `test: /\.jsx$/` 组合，因此只会编译 `.js` 或 `.jsx` 文件。

示例：

编译 `p-queue`：

```ts
['p-queue'];
```

编译 `p-queue` 与 `@mapbox/mapbox-gl-style-spec`，但排除其 `dist/` 目录与嵌套 `node_modules`：

```ts
const styleSpecRoot = path.resolve(
  import.meta.dirname,
  'node_modules/@mapbox/mapbox-gl-style-spec'
);

[
  'p-queue',
  {
    include: styleSpecRoot,
    exclude: [
      path.join(styleSpecRoot, 'dist'),
      path.join(styleSpecRoot, 'node_modules')
    ]
  }
];
```

### postcss.plugins

类型：`Array<Function> | Function`。
默认值：[Autoprefixer]。

通过 [`styles`] 加载的所有 CSS 都会经过 [PostCSS](http://postcss.org/) 处理，因此可以应用任意 [PostCSS 插件](https://github.com/postcss/postcss/blob/master/docs/plugins.md)。
默认只应用 [Autoprefixer]。

如果传入函数，它会接收默认数组作为参数，并应返回新数组。
如果只需要增删一两项，使用转换函数会更方便。

### assetsInclude

类型：`Array<string> | Function`。
默认值：`['jpeg', 'jpg', 'png', 'gif', 'webp', 'mp4', 'webm', 'woff', 'woff2']`。

需要交给 Rspack [file-loader](https://github.com/webpack-contrib/file-loader) 处理的文件扩展名数组。

如果传入函数，它会接收默认数组作为参数，并应返回新数组。
如果只需要增删一两项，使用转换函数会更方便。

### markdown

类型：`Object`。

Markdown 页面会经过 [jsxtreme-markdown-loader](https://github.com/ohmyray/jsxtreme-markdown-loader)，它调用 [`jsxtremeMarkdown.toComponentModule`] 处理 Markdown。
该选项会直接传给 [`jsxtremeMarkdown.toComponentModule`]。

Batfish 默认禁用 `precompile`，因为生成组件之后会由 Rspack 内置 SWC loader 转换。如果传入自定义 `babel.plugins`、`babel.presets` 或 `babel.presetEnv`，使用自定义 `template`，设置 `precompile: true`，或在 `prependJs` 中导入 `@israyyo/batfish/modules/md`，Batfish 会对 Markdown 页面回退到 Babel，确保这些选项继续生效。

完整细节请阅读 [`jsxtremeMarkdown.toComponentModule` 的 `options`](https://github.com/ohmyray/jsxtreme-markdown#options-1)。
以下是 Batfish 中较常使用的选项：

- `remarkPlugins` 与 `rehypePlugins`：提供 [remark](https://github.com/wooorm/remark) 与 [rehype](https://github.com/wooorm/rehype) 插件，在 Markdown 转换 React 组件时应用。插件种类丰富，包括标题 slug 注入、Markdown 语法扩展、代码块语法高亮等。
- `prependJs`：为站点中*每个* Markdown 页面预置 JS 导入。例如让所有 Markdown 页面都能使用某个工具函数。

### promisePolyfill

类型：`boolean`。
默认值：`true`。

Rspack 与 Batfish 都依赖 Promise，因此如需支持 IE11，需要 Promise polyfill。

默认会在 vendor bundle 开头插入 [es6-promise](https://github.com/stefanpenner/es6-promise) 的自动 polyfill。
**如果希望使用自己的 Promise polyfill，应将该选项设为 `false`**（例如通过某个 Babel 工具自行注入 [core-js](https://github.com/zloirock/core-js) polyfill 时）。

### inlineJs

类型：`Array<Object>`。

如果需要在 Rspack bundle 之前把 JS 内联到静态 HTML 中，这是推荐方式。

开发服务器中，它们会被添加到 Rspack bundle 开头以便调试（应保留 sourcemap）。
静态构建中，它们会被直接注入 `<head>`。

每个条目包含以下属性：

- **filename**（`string`）：JS 文件路径。
- **uglify**（`boolean`，默认 `true`）：静态构建插入 `<head>` 前是否使用 [UglifyJs] 压缩该文件。

### incremental

类型：`boolean`。
默认值：`false`。

开启后，`batfish build` 会按页面把渲染好的静态 HTML 缓存到临时目录，只有部分页面变化时复用未变化的页面缓存；完全无变化的构建还会校验上次构建的输入和输出快照，直接跳过编译与 HTML 渲染。任意源码、依赖、配置或输出发生变化时会回退到常规编译流程，并只重新渲染、内联受影响的页面。当 CSS 保持外链（`inlineCss: false`）时，仅修改 CSS 会复用全部页面缓存，只更新输出 HTML 中的样式表 URL；如果所有路由都命中页面缓存，还会跳过静态渲染器 bundle 的编译。开启内联 CSS（`inlineCss: true`）时，构建会缓存预渲染页面模板，仅修改 CSS 时复用这些模板，跳过静态 bundle 编译与 React 页面渲染，直接重新内联新样式表。页面与模板缓存 key 会包含 Batfish 运行时与环境变量文件有效值的指纹，本地修改编译器源码或 `.env` 后缓存会自动失效。当客户端源码与编译器依赖未变化时，还会在临时目录中缓存浏览器 bundle 产物、chunk hash 与路由清单，因此仅修改 CSS 时也会跳过客户端 Rspack 编译（设置 `webpack.stats: true` 可禁用客户端 bundle 复用）。对于使用进程内内联 CSS 的站点，模板缓存命中时会将模板恢复、CSS 内联、页面缓存写入与最终 HTML 输出合并为单趟处理。对于不包含资源引用或 `@import` 的本地固定样式表，也会缓存编译后的 CSS。

### sitemap

类型：`boolean | Object`。
默认值：`true`。

默认情况下，如果设置了 [`origin`]，运行 `batfish build` 时会生成 `sitemap.xml` 并放入 [`outDir`]。

- 不需要 sitemap 时可设为 `false`。
- 如需从 sitemap 排除文件或目录，将 `sitemap` 设为：

```ts
sitemap: {
  ignoreFile: 'path/to/sitemap-ignore.cjs';
}
```

`ignoreFile` 的值是 CommonJS 模块路径（相对于 `process.cwd()`），该模块导出不应包含进 sitemap 的文件路径或目录数组。每个路径必须包含 [`outDir`]，因为生成的 sitemap 已经自动跳过 `404.html`。

如果要为每个页面声明多语言版本，可以添加 `alternates` 解析函数。Batfish 会把站点相对输出路径传给它（首页为 `''`，其他例如 `'configuration/'`、`'zh/configuration/'`），并将返回的绝对 URL 写成 `<xhtml:link rel="alternate" hreflang="…" href="…">`：

```ts
sitemap: {
  alternates: (pathname) => {
    const path = pathname ? `/${pathname}` : '/';
    return [
      { hreflang: 'en', href: new URL(path, 'https://example.com/').href },
      {
        hreflang: 'zh-CN',
        href: new URL(`/zh${path}`, 'https://example.com/').href
      },
      {
        hreflang: 'x-default',
        href: new URL(path, 'https://example.com/').href
      }
    ];
  };
}
```

示例：

```js
// sitemap-ignore.cjs
const path = require('node:path');

module.exports = [
  path.join(process.cwd(), '_batfish_site/assets/'),
  path.join(process.cwd(), '_batfish_site/demo/simple-map.html')
];
```

### production

类型：`boolean`。
默认值：`start` 为 `false`，`build` 为 `true`。

是否进行生产构建（例如压缩文件、移除 React 开发代码）。

Rspack devtool 设置按 `devtool` 分组，区分开发构建与生产构建。每个字段接受 [Rspack devtool 值](https://webpack.js.org/configuration/devtool/#devtool)，或设为 `false` 关闭 source map。各值的优缺点可查看 Rspack 文档。

### devtool.development

类型：`string | false`。
默认值：`'cheap-module-source-map'`。

[Rspack devtool 值](https://webpack.js.org/configuration/devtool/#devtool)。
各值的优缺点可查看 Rspack 文档。

### devtool.production

类型：`string | false`。
默认值：`false`。

[Rspack devtool 值](https://webpack.js.org/configuration/devtool/#devtool)。
各值的优缺点可查看 Rspack 文档。

### emptyOutDir

类型：`boolean`。
默认值：`true`。

默认在执行 `start` 与 `build` 前清空 [`outDir`]。
设为 `false` 则保留现有输出目录内容，只向其中添加文件。

页面发现、复制与排除按 `pages` 分组。所有字段都接受相对于 [`srcDir`] 的 glob。

### pages.copy

类型：`Array<string>`。

相对于 [`srcDir`] 的 glob 数组。

默认情况下，[`srcDir`] 中所有 `.js`、`.jsx`、`.ts`、`.tsx` 与 `.md` 文件都会作为页面处理并生成对应路径的 HTML 文件。
如果希望把这些页面源文件作为静态文件复制，而不生成对应 HTML，请使用该选项。

例如 `scripts/` 目录中的 `.js` 文件都不是页面，而是希望以 `/scripts/*.js` URL 暴露的静态 JavaScript 文件，可以设置 `pages: { copy: ['scripts/**/*.js'] }`。

### pages.include

类型：`Array<string>`。

白名单选项，接收指示需要构建页面的 glob 数组。留空则包含所有页面。

开发期间可使用该选项仅构建指定页面以加快构建速度。
传给 Rspack 的文件更少，构建更快。

`batfish start --include` 操作的就是该选项；通常应通过 CLI 使用，而不是直接写入配置。

**只应在开发期间使用该选项。**

### pages.ignore

类型：`Array<string>`。

相对于 [`srcDir`] 的 glob 数组。

默认情况下，[`srcDir`] 中所有不是页面源文件（`.js`、`.jsx`、`.ts`、`.tsx`、`.md`）的文件都会被复制到 [`outDir`] 对应路径。
（参见[“pages 目录中的非页面文件”]了解用途。）
但有时希望让某些文件与页面放在一起，却*不*复制到 [`outDir`]，因为它们不应在部署后通过公开 URL 访问。

该选项可指定不需要复制的 [`srcDir`] 内文件。

例如，如果 [`srcDir`] 中的 HTML 文件会由 JS 页面通过 [Rspack 的 raw-loader] 导入，可以通过 `pages: { ignore: ['**/*.html'] }` 防止它们被复制到 [`outDir`]。

### webpack.clientTransform

类型：`Function`。

客户端 bundle 的 Rspack 配置在使用前会经过该函数处理。
**只应在明确了解后果时使用！**
注意不要修改 Batfish 依赖的配置。

### webpack.staticTransform

类型：`Function`。

静态服务端 bundle 的 Rspack 配置在使用前会经过该函数处理。
**只应在明确了解后果时使用！**
注意不要修改 Batfish 依赖的配置。

### pageCss

类型：`boolean`。
默认值：`true`。

设为 `false` 可禁用 Batfish 用于通过 PostCSS 编译 `.css` 并转换为可按需渲染的 React 组件的极简 loader。
详情参见[“页面级 CSS”]。

关闭后可以使用其他 Rspack loader 处理 `.css` 文件。

### host

类型：`string`。
默认值：所有网卡接口。

开发服务器（`batfish start`）监听的主机名或 IP 地址。
省略时监听所有网络接口，并在可用时额外输出外部访问地址。
设置回环地址（如 `127.0.0.1`）可将访问限制在本机。
`batfish start --host [host]` 命令行参数会覆盖该配置；不带值使用 `--host` 时监听所有接口（`0.0.0.0`）。

### port

类型：`number`。
默认值：`8080`。

开发服务器首选端口。
如果指定端口不可用，会改用其他端口；启用 `strictPort` 时则会直接报错。

### strictPort

类型：`boolean`。
默认值：`false`。

设为 `true` 时，如果首选端口已被占用，会直接报错而不是自动选择其他端口。
该配置同时适用于 `batfish start` 与 `batfish serve-static`。
`batfish start --strictPort` 与 `batfish serve-static --strictPort` 可在单次运行时启用；`--no-strict-port` 或 `--strictPort=false` 可在单次运行时关闭配置文件中的设置。
端口设为 `0` 时仍会由操作系统自动分配可用端口。

### verbose

类型：`boolean`。
默认值：`false`。

设为 `true` 时，控制台会输出更多信息。

[uglifyjs]: https://github.com/mishoo/UglifyJS2
[autoprefixer]: https://github.com/postcss/autoprefixer
["为 url 加前缀"]: /zh/overview/#为-url-加前缀
[`outdir`]: #outdir
[`srcdir`]: #srcdir
[`styles`]: #styles
[`babel.exclude`]: #babelexclude
[`spa`]: #spa
[`router.links`]: #routerlinks
[`router.scrollrestoration`]: #routerscrollrestoration
[`markdown`]: #markdown
[`inlinecss`]: #inlinecss
["注入数据"]: /zh/advanced-usage/#注入数据
["页面级 css"]: /zh/advanced-usage/#页面级-css
[`jsxtrememarkdown.tocomponentmodule`]: https://github.com/ohmyray/jsxtreme-markdown#tocomponentmodule
[link-hijacker]: https://github.com/ohmyray/link-hijacker
[webpack `condition`]: https://webpack.js.org/configuration/module/#condition
[@babel/preset-react]: https://babeljs.io/docs/plugins/preset-react/
[@babel/preset-env]: https://babeljs.io/docs/plugins/preset-env/
[`babel.presetenv`]: #babelpresetenv
[options for @babel/preset-env]: https://babeljs.io/docs/plugins/preset-env/#options
["pages 目录中的非页面文件"]: /zh/overview/#pages-目录中的非页面文件
[rspack 的 raw-loader]: https://github.com/webpack-contrib/raw-loader
[scroll-restorer]: https://github.com/ohmyray/scroll-restorer
[`webpack.static.ignore`]: #webpackstaticignore
[`webpack.static.stubcomponents`]: #webpackstaticstubcomponents
[`devbrowsers`]: #devbrowsers
[`browsers`]: #browsers
[`origin`]: #origin
[`sitemap`]: #sitemap
["单页应用的极简构建"]: /zh/advanced-usage/#单页应用的极简构建
["页面内路由"]: /zh/advanced-usage/#页面内路由
