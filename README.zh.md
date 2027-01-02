# Batfish

[English](./README.md) | 简体中文

由 React 与 Rspack 驱动的静态站点生成器。

![Batfish 标志](./batfish-dark.png)

## 目录

- [其他文档](#其他文档)
- [目标](#目标)
- [安装](#安装)
- [快速开始](#快速开始)
  - [创建文档站](#创建文档站)
- [API](#api)
  - [配置](#配置)
  - [CLI](#cli)
  - [Node API](#node-api)
- [页面](#页面)
  - [JS 与 TypeScript 页面](#js-与-typescript-页面)
  - [Markdown 页面](#markdown-页面)
  - [pages 目录中的非页面文件](#pages-目录中的非页面文件)
  - [找不到路径：404](#找不到路径404)
- [路由](#路由)
  - [链接](#链接)
  - [为 URL 加前缀](#为-url-加前缀)
  - [以编程方式切换页面](#以编程方式切换页面)
- [CSS](#css)
- [文档 `<head>`](#文档-head)
- [开发服务器](#开发服务器)
- [进阶用法](#进阶用法)
- [与其他 React 静态站点生成器的比较](#与其他-react-静态站点生成器的比较)

## 其他文档

- [`docs/zh/q-and-a.md`](docs/zh/q-and-a.md)
- [`docs/zh/configuration.md`](docs/zh/configuration.md)
- [`docs/zh/advanced-usage.md`](docs/zh/advanced-usage.md)
- [`docs/zh/batfish-modules.md`](docs/zh/batfish-modules.md)
- [`docs/zh/cli.md`](docs/zh/cli.md)
- [`docs/zh/node-api.md`](docs/zh/node-api.md)
- [`docs/zh/architecture.md`](docs/zh/architecture.md)
- [`docs/zh/api/types.md`](docs/zh/api/types.md)

英文文档可查看 [`docs/q-and-a.md`](docs/q-and-a.md)、[`docs/configuration.md`](docs/configuration.md)、[`docs/advanced-usage.md`](docs/advanced-usage.md)、[`docs/batfish-modules.md`](docs/batfish-modules.md)、[`docs/cli.md`](docs/cli.md)、[`docs/node-api.md`](docs/node-api.md)、[`docs/architecture.md`](docs/architecture.md) 和 [`docs/api/types.md`](docs/api/types.md)。

`docs-site/` 中的文档站由 Batfish 自身构建。运行 `pnpm run docs:build` 生成 `docs-site/dist`，或运行 `pnpm run docs:dev` 在本地预览。

## 目标

Batfish 希望提供使用 React 和 Rspack 构建优秀静态网站所需的*核心能力*。

- **（通用）React。**
  使用 React 组件作为构建单元。
  你的组件会在构建时渲染为 HTML 页面，然后在运行于浏览器时挂载以实现交互。
- **能力增强的 Markdown 页面。**
  Batfish 支持 [jsxtreme-markdown] 页面，可以在其中插值 JS 表达式与 JSX 元素。
- **具备关键特性且开销极小的客户端路由。**
  很多场景下不需要庞大的路由库，但确实需要经常被忽略的能力，例如自动链接劫持（通过 [link-hijacker]）、基于意图的代码块预取，以及滚动位置恢复（通过 [scroll-restorer]）。
- **必要的优化。**
  JS bundle 按页面拆分并按需加载。
  资源文件名带哈希以支持长期缓存。
  将关键 CSS 内联进静态 HTML（通过 [postcss-html-filter]）。
  等等。
- **极简配置。**
  虽然几乎所有用户都会设置几项配置属性，但你可能不需要更多——而且没有任何必填项。
- **克制。**
  Batfish 并不打算成为一个自成体系的生态。
  我们让代码库专注于有限的问题集合，同时通过清晰地暴露底层工具（React、Rspack 与 Babel）来提供扩展能力。
  我们也尝试将通用能力抽象为独立的 npm 包，例如 [jsxtreme-markdown]、[link-hijacker] 和 [scroll-restorer]。
  你可以在 Batfish 之外使用这些包——它们并不绑定 Batfish 的约定或配置。

## 安装

你需要：

- Node 20.19+ 或 22.12+
- npm 9+

如果不确定 Node 和 npm 版本是否最新，请在安装依赖前运行 `nvm use`。如果还没有安装 NVM，可以[查看安装说明](https://github.com/nvm-sh/nvm/blob/master/README.md#installing-and-updating)。

除了安装本包，还建议做几件事：

- 安装 peer 依赖：
  ```
  npm install --save react react-dom react-helmet
  ```
- 将 `_batfish*` 加入 `.gitignore`，也可以加入其他忽略文件（例如 `.oxlintrc.json`）。
  Batfish 生成的文件会放在 `_batfish_site` 和 `node_modules/.cache/batfish` 中。

```
npm install --save @israyyo/batfish
```

**不要全局安装 Batfish CLI。**
请将 Batfish 作为项目的 npm 依赖安装，然后通过 npm `"scripts"`、npx 或 `node_modules/.bin/batfish` 使用 CLI。

最简单的方式是在 `package.json` 中配置 npm scripts：

```
"scripts": {
  "start": "batfish start",
  "build": "batfish build",
  "serve-static": "batfish serve-static"
}
```

然后按需运行 `npm run start`、`npm run build` 和 `npm run serve-static`。

## 快速开始

### 创建文档站

使用 Batfish 文档模板快速创建一个文档站：

```bash
npm create @israyyo/batfish@latest my-docs
cd my-docs
npm install
npm run dev
```

该模板包含响应式文档布局、侧边栏导航、目录、Markdown 示例页面以及精简的 `batfish.config.mjs`。
`--title` 和 `--install` 等选项请查看 [`packages/create-batfish`](packages/create-batfish)。

传入 `--vue`（或 `--framework vue`）可以生成 Vue 文档模板：使用 `framework: 'vue'`，
并用 Vue 单文件组件编写 Markdown 布局和示例页面：

```bash
npm create @israyyo/batfish@latest my-vue-docs --vue
```

**开始使用 Batfish 的最低配置。**

- 安装 Batfish 及其 peer 依赖。
  ```
  npm install --save @israyyo/batfish react react-dom react-helmet
  ```

- 在 `package.json` 中创建 3 个新的 `script`：
  ```
  "start": "batfish start",
  "build": "batfish build",
  "serve-static": "batfish serve-static"
  ```

- 在 `src/pages/index.tsx` 创建第一个页面文件。

- 在该文件中默认导出一个 React 组件并渲染内容，例如：

  ```tsx
  import React from 'react';

  export default function Home() {
    return <div>Hello world</div>;
  }
  ```

- 运行 `npm run start`。

- 打开终端中打印的 URL。

- 构建你的网站。

- 准备部署时，运行 `npm run build` 构建生产站点，然后运行 `npm run serve-static` 检查输出到 `_batfish_site/` 中的生产站点。

- 将 `_batfish_site/` 目录部署到互联网。

如果需要添加配置，请在项目根目录创建 `batfish.config.ts` 模块。
参见[“配置”](#配置)。

一个简单的示例项目可查看 [`examples/basic/`](examples/basic)。
没有配置的项目可查看 [`examples/no-config/`](examples/no-config)。
Vue 渲染的文档站可查看 [`examples/vue/`](examples/vue)，React 站点中嵌入 Vue 岛屿可查看 [`examples/vue-islands/`](examples/vue-islands)。
更进阶的示例项目可查看 [`examples/miscellany/`](examples/miscellany)。

## API

### 配置

默认情况下，所有 Batfish CLI 命令都会在项目根目录按顺序查找 `batfish.config.js`、`batfish.config.ts`、`batfish.config.mts`、`batfish.config.mjs` 或 `batfish.config.cjs`。
该模块应默认导出一个返回配置对象的函数。
TypeScript 配置文件由 Node.js 22.18+ 原生加载。

例如：

```ts
import type { SiteConfigInput } from '@israyyo/batfish';

export default function config(): SiteConfigInput {
  return {
    base: '/my/site/base/path',
    origin: 'https://www.mydomain.com'
    // 在此添加更多配置项……
  };
}
```

查看 [`docs/zh/configuration.md`](docs/zh/configuration.md) 了解所有配置 Batfish 的方式。

Batfish 默认使用 React。设置 `framework: 'vue'` 后，可以用 Vue 单文件组件编写页面，
Markdown 页面也会通过 Vue SSR 与客户端 hydration 渲染。React 站点还可以通过
`vue: { islands: true }` 和 `@israyyo/batfish/modules/vue-island` 导出的 `VueIsland`
组件嵌入 Vue SFC 岛屿：

```ts
export default function config() {
  return {
    framework: 'vue' // 或者：vue: { islands: true }
  };
}
```

Vue 模式下，`srcDir` 下可以是 `.vue` 页面文件，front matter 写在文件开头的 HTML
注释中；Markdown 页面通过 `markdown.wrapper` 使用 Vue 组件作为布局。

### CLI

CLI 提供以下命令：

- `start`：启动开发服务器并监听文件变化，按需重新构建与刷新。
- `build`：构建静态站点。
- `serve-static`：托管静态站点。
- `write-babelrc`：写出供测试运行器等其他进程使用的 `.babelrc` 文件。

所有命令都会在当前工作目录或 `--config` 指定的位置查找配置模块。

更多细节可运行 `batfish --help` 或查看 [`docs/zh/cli.md`](docs/zh/cli.md)。

**不要全局安装 Batfish CLI。**
请将 Batfish 作为 npm 依赖安装，并通过 npm `"scripts"`、npx 或 `node_modules/.bin/batfish` 使用 CLI。

### Node API

通常应该使用 Batfish CLI。
但如果需要在 Node 进程中完全控制构建流程，CLI 的全部能力也都可以通过 Node API 使用。

参见 [`docs/zh/node-api.md`](docs/zh/node-api.md)。

## 页面

**站点 URL 由 [`srcDir`] 的结构决定。**
JavaScript 系列文件（`.js`、`.jsx`、`.ts`、`.tsx`）与 Markdown 文件（`.md`）会直接映射到对应 URL。

因此 `src/pages/industries/real-estate.js` 对应 `/industries/real-estate/`，
`src/pages/about/index.md` 对应 `/about/`。

渲染页面时，组件会收到以下 props：

- `location`：浏览器当前的 [Location](https://developer.mozilla.org/zh-CN/docs/Web/API/Location)。
  （静态构建期间只包含 `pathname` 属性。）
- `frontMatter`：页面解析后的 front matter（由 [gray-matter] 解析）。

### JS 与 TypeScript 页面

TSX、TS、JSX 与 JS 页面必须通过 `export default` 导出 React 组件（CommonJS JavaScript 页面使用 `module.exports`）。

这些页面可以在 `/*---` 与 `---*/` 包围的块注释中编写 front matter。

例如：

```tsx
/*---
title: Power tie catalog
---*/
import React from 'react';

interface PowerTiePageProps {
  frontMatter: {
    title: string;
  };
}

export default function PowerTiePage(props: PowerTiePageProps) {
  return (
    <div>
      <h1>{props.frontMatter.title}</h1>
      <p>Content forthcoming ...</p>
    </div>
  );
}
```

### Markdown 页面

Markdown 页面可以使用 `---` 包围的 front matter。

**这些文件会被解析为 [jsxtreme-markdown]，因此 Markdown 文本中可以包含插值 JS 表达式与 JSX 元素！**
它们会被转换为 React 组件。

页面的所有 props（例如 `frontMatter`、`location`）都可以通过 `props` 访问，例如 `props.frontMatter.title`。

例如：

```md
---
title: Power tie catalog
---

# {{ props.frontMatter.title }}

Content forthcoming ...
```

如果还没有接触过 [jsxtreme-markdown]，可以[在线试用](https://mapbox.github.io/jsxtreme-markdown/)。

#### Markdown 页面包装组件

每个 Markdown 页面都需要一个包装组件。
你可以指定站点级默认包装组件，也可以为特定 Markdown 页面指定包装组件。
包装组件应是一个 React 组件（模块的默认导出），接收页面 props，并渲染 `{this.props.children}` 作为 Markdown 内容。
由于它会在 `this.props.frontMatter` 中收到页面 front matter，你可以利用 front matter 填充包装组件的不同部分（类似 Jekyll 布局）。

示例：

```tsx
// blog-post-wrapper.tsx
import React from 'react';
import { MyPageShell } from './my-page-shell';

interface BlogPostWrapperProps {
  frontMatter: {
    title: string;
    summary: string;
    date: string;
  };
  children?: React.ReactNode;
}

export default function BlogPostWrapper(props: BlogPostWrapperProps) {
  const { frontMatter } = props;
  return (
    <MyPageShell>
      <h1>{frontMatter.title}</h1>
      <p>
        <strong>Summary:</strong> {frontMatter.summary}
      </p>
      <p>Posted on {frontMatter.date}</p>
      {props.children}
    </MyPageShell>
  );
}
```

```markdown
---
wrapper: '../path/to/blog-post-wrapper'
title: Today I cleaned my refrigerator
summary: You can't put off your responsibilities forever, and refrigerators do not clean themselves. So I cleaned my refrigerator.
date: January 7, 2016
---

## Why did I do it

Things had started to smell ...

## How did I do it

I love shopping for cleaning supplies ...
```

传给 Markdown 包装组件的 front matter 会额外包含 `headings` 字段，记录 Markdown 中的标题信息。
其中包括自动添加到标题元素的 `id` 属性对应的 `slug`，可用于生成目录。
（详见[“为 Markdown 页面生成目录”]。）

进一步了解 Markdown 包装组件的用法可查看 [`examples/miscellany/`](examples/miscellany) 和 [`examples/table-of-contents/`](examples/table-of-contents)。

#### 在 jsxtreme-markdown 中导入 JS 模块

在 jsxtreme-markdown 组件中，可以通过 [`prependJs` front matter](https://github.com/ohmyray/jsxtreme-markdown/tree/master/packages/jsxtreme-markdown#prependjs) 指定在插值代码中使用的 JS 模块。
列出 `import` 或 `require` 语句，以定义插值 JS 和 JSX 中可用的变量。

默认始终包含以下语句：

- `import { prefixUrl } from '@israyyo/batfish/modules/prefix-url'`：参见[为 URL 加前缀]。
- `import { routeTo } from '@israyyo/batfish/modules/route-to'`：参见 [`route-to`] 模块文档。

因此这些函数无需额外配置即可使用。
你也可以导入自己的模块做更多事情。

示例：

```markdown
---
prependJs:
  - "import { myDateFormatter } from './path/to/my-date-formatter';"
---

Learn more about [security]({{prefixUrl('/about/security')}}).

Today is {{myDateFormatter('2015-08-21')}}
```

### pages 目录中的非页面文件

有时需要把资源放到特定 URL，例如根目录的 `favicon.ico`，或用于社交媒体 `<meta>` 标签的特殊图片。
因此，**在静态构建期间，[`srcDir`] 中的非页面文件会被直接复制到目标位置的相同路径。**

*但在页面中访问这些文件时，需要使用根相对或绝对 URL。*
也就是说，在 `src/pages/foo/bar.js` 中不能通过 `bar.jpg` 访问 `src/pages/foo/bar.jpg`，而应使用 `/foo/bar.jpg`。
也可以[为 URL 加前缀](#为-url-加前缀)。

### 找不到路径：404

在 [`srcDir`] 根目录中添加 `404.js`（或其他支持的扩展名，例如 `404.tsx` 或 `404.md`），即可创建自定义 404 页面。

开发模式访问无效路径时会显示该 404 页面。
进行[生产构建]时，Batfish 会将 404 页面写入 `404.html`；使用 `serve-static` 在本地托管生产构建时，未知路由会返回该页面与 404 状态码。
托管服务商也应针对缺失路由返回 `404.html`。

## 路由

Batfish 会基于 Rspack 的页面拆分构建一个极简客户端路由。

### 链接

**你可以在整个站点中直接使用普通 `<a>` 元素。**
用户点击链接时，Batfish 会检查链接的 `href` 是否指向已知页面。
是则使用客户端路由，否则按普通链接行为处理。

如果希望某个 `<a>` 不启用链接劫持（例如用于页面内部自己的路由），可以给它（或任意祖先元素）添加 `data-batfish-no-hijack` 属性。

这些能力由 [link-hijacker] 实现。

### 为 URL 加前缀

使用 [`prefix-url`] 模块，根据 [`base`] 与 [`origin`] 配置项为 URL 加前缀。

### 以编程方式切换页面

在 JavaScript 中切换页面请使用 [`route-to`] 模块。

## CSS

通过 [`styles`] 配置项为站点添加样式表。
按期望顺序列出所有样式表 URL 或文件路径，Batfish 会将它们拼接并加入构建。
也可以通过 [`postcss.plugins`] 配置项让它们经过任意 [PostCSS] 插件处理。

**静态构建期间，每个页面相关的 CSS 会被内联注入，完整样式表则会在页面其余部分渲染后延迟加载。**
这项优化避免外部样式表阻塞渲染，让页面内容尽快可见。
（由 [postcss-html-filter] 实现。）

样式表中 `url()` 引用的资源会被哈希并复制到 Batfish 的 [`outDir`]。

如果发现有很多只用于单个页面的 CSS 规则，也可以添加页面级 CSS（经过相同的 PostCSS 管线）。
详见[“页面级 CSS”]。

**如果你想绕过这套 CSS 系统使用自己的方案，完全可以。**
可以使用 [`webpack.loaders`] 与 [`webpack.plugins`] 配置项实现所需功能。

（有疑问或担心？请查看 [CSS 相关问答](docs/zh/q-and-a.md)。）

## 文档 `<head>`

**使用 [react-helmet] 添加文档 `<head>` 中的内容**（例如 `<title>` 与 `<meta>` 标签）。

Batfish 对 [react-helmet] 有 [peer dependency](https://nodejs.org/en/blog/npm/peer-dependencies/)。
你几乎一定会用到它。
一种推荐模式是创建 `PageShell` React 组件，接收 props 并填充该页面的 `<head>`。

## 开发服务器

开发服务器（用于 `start` 与 `serve-static` 命令）内置轻量级的 Server-Sent Events 实时刷新，跨设备测试体验很好。

修改文件后，Rspack 会重新编译：修改页面时只刷新对应路由，修改共享代码或路由集合时回退为全量刷新；修改样式表时只更新样式链接，不重载页面。

（为什么没有热模块替换？
因为它的麻烦可能超过收益。
不过如果你愿意贡献这个功能，欢迎提交 issue。）

## 进阶用法

更多文档参见 [`docs/zh/advanced-usage.md`](docs/zh/advanced-usage.md)。

## 与其他 React 静态站点生成器的比较

Batfish 源于我们在使用 React 组件构建网站时遇到的一系列问题。
我们首先关注问题本身，尝试找到有效、聚焦且极简的解决方案。
有时会使用成熟工具，例如 Rspack；
有时则会绕开 React Router 等流行工具，选择更贴合需求的自研方案。

因此，Batfish 比 [Gatsby](https://www.gatsbyjs.org/) 和 [Next.js](https://github.com/zeit/next.js/) 等项目更小、更克制。
它是对底层工具的轻量封装，而不是独立生态——更像是通往现有生态的入口。

Batfish 还包含一些我们认为重要但类似项目常忽略的能力，例如强大的 Markdown 集成与链接劫持。
（我们也尽量以可复用的方式实现这些能力。
  欢迎在你的 Gatsby 站点中试试 [jsxtreme-markdown]！）

由于我们用 Batfish 支撑重要项目，因此优先考虑最终用户（网站访问者）的需求，以及系统的稳定性、简洁性与清晰度。

欢迎告诉我们你的想法！

![The batfish](https://upload.wikimedia.org/wikipedia/commons/thumb/2/2d/Longnose_batfish.jpg/320px-Longnose_batfish.jpg)

[配置]: #配置

[页面]: #页面

[为 url 加前缀]: #为-url-加前缀

[`srcDir`]: docs/zh/configuration.md#srcdir

[`outDir`]: docs/zh/configuration.md#outdir

[`data`]: docs/zh/configuration.md#data

[`base`]: docs/zh/configuration.md#base

[`origin`]: docs/zh/configuration.md#origin

[生产构建]: docs/zh/configuration.md#production

[`styles`]: docs/zh/configuration.md#styles

[`promisePolyfill`]: docs/zh/configuration.md#promisepolyfill

[`webpack.loaders`]: docs/zh/configuration.md#webpackloaders

[`webpack.plugins`]: docs/zh/configuration.md#webpackplugins

[jsxtreme-markdown]: https://github.com/ohmyray/jsxtreme-markdown

[link-hijacker]: https://github.com/ohmyray/link-hijacker

[scroll-restorer]: https://github.com/ohmyray/scroll-restorer

[react-helmet]: https://github.com/nfl/react-helmet

[postcss-html-filter]: https://github.com/ohmyray/postcss-html-filter

[postcss]: http://postcss.org/

["injecting data"]: docs/zh/advanced-usage.md#注入数据

[`postcss.plugins`]: docs/zh/configuration.md#postcssplugins

[gray-matter]: https://github.com/jonschlinkert/gray-matter

[`route-to`]: docs/zh/batfish-modules.md#route-to

[`prefix-url`]: docs/zh/batfish-modules.md#prefix-url

["page-specific css"]: docs/zh/advanced-usage.md#页面级-css

["generating tables of contents for markdown pages"]: docs/zh/advanced-usage.md#为-markdown-页面生成目录
