# 进阶用法

![](../../batfish-ultra.png)

## 草稿页面

front matter 中带有 `published: false` 的页面会被视为草稿页面。

开发模式下草稿页面会被构建并且可见。
但在[`production`] 构建中**不会**包含这些页面，服务器应将其按 404 处理。

## 注入数据

大多数时候，你应该把数据存为 JSON 或 JS，并按需 `import` 或 `require`。
没有什么特别的。

但是，如果你要处理*大量*数据；这些数据会被多个页面使用；而每个页面又不需要*全部*数据——你可能不希望把*所有*数据都打进 JS bundle，而是希望控制哪些数据进入哪些 bundle。

这可以通过 [`dataSelectors`] 配置项实现。
将数据存为 JSON 或 JS（放在项目任意位置），然后通过配置中的 [`dataSelectors`] 指定要注入各页面的数据。
[`dataSelectors`] 也可以访问构建期数据，例如所有待编译页面的 front matter。

每个 data selector 都会生成一个模块，可通过 `import` 把返回值注入组件或页面。
**每个 data selector 的返回值就是 `@israyyo/batfish/data/[selector-name-kebab-cased]` 模块的默认导出。**

示例：

```ts
// batfish.config.ts
import type { BatfishConfigInput } from '@israyyo/batfish';
import myBigData from './data/recipes';

export default function config(): BatfishConfigInput {
  return {
    /* ... */
    dataSelectors: {
      posts: (data) =>
        data.pages.filter((page) => /\/posts\//.test(page.path)),
      fancyDesserts: () => myBigData.recipes.desserts
    }
  };
}
```

```tsx
// src/pages/index.tsx
import React from 'react';
import { DessertDisplay } from '../components/dessert-display';
import posts from '@israyyo/batfish/data/posts';
import fancyDesserts from '@israyyo/batfish/data/fancy-desserts';

export default function HomePage() {
  return (
    <div>
      <h1>Page!</h1>
      <h2>Posts</h2>
      {posts.map((post) => (
        <div key={post.path}>
          <a href={post.path}>{String(post.frontMatter.title)}</a>
        </div>
      ))}
      <h2>Desserts</h2>
      {fancyDesserts.map((dessert) => (
        <DessertDisplay key={dessert.id} {...dessert} />
      ))}
    </div>
  );
}
```

## 页面内路由

如果希望在 Batfish 页面*内部*使用客户端路由库（例如 [React Router] 或 [nanorouter]），请在页面 front matter 中添加 `internalRouting: true`。

声明页面存在内部路由后，任何*以*该页面路径*开头*的 URL 都会被视为匹配。
例如页面为 `pages/animals.tsx` 时，`/animals/` 会正常匹配，`/animals/tiger/` 与 `/animals/zebra/` 也*会*匹配。
页面内使用的客户端路由库可以决定如何处理剩余 URL 部分。

查看 [`examples/internal-routing`](../../examples/internal-routing) 了解具体用法。

## 单页应用的极简构建

### 关闭 Batfish 路由

如果应用只有一个页面，或者所有客户端路由都由其他路由库处理（例如 [React Router] 或 [nanorouter]），可以完全关闭 Batfish 路由。

将 [`spa`] 配置项设为 `true` 即可。
更多影响请查看 [`spa`] 选项文档。

### 最小化静态 HTML 构建

你可能希望减少静态构建时需要解析与执行的代码量。

一个原因是让静态构建尽可能快：不必把*所有*代码都交给 Webpack，只需传入生成最小静态 HTML 所需的代码。

另一个原因是允许编写或导入完全依赖浏览器环境（全局 `window` 对象）的代码，而不会在静态构建时遇到错误。

对于生产应用，通常需要考虑 JS 下载执行*之前*要渲染什么，因此可以这样做：

- 在单页中包含应用外壳与加载状态。
- 在页面的 `componentDidMount` 钩子中动态执行 `import(/* webpackMode: "eager" */ '../path/to/app')` 加载主应用组件。
  （`/* webpackMode: "eager" */` 告诉 Webpack 不要为该文件创建独立异步 chunk，而是合并进主客户端 bundle。）
- 使用 [`webpack.static.ignore`] 阻止 '../path/to/app' 进入静态构建。
- 将 [`staticHtmlInlineDeferCss`] 设为 `false`，避免出现未样式化内容闪烁。

例如：

```tsx
// src/pages/index.tsx -- statically rendered page shell.
import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import InitialLoadingState from '../initial-loading-state';
import type { ComponentType } from 'react';

export default function HomePage() {
  const [App, setApp] = useState<ComponentType | null>(null);

  useEffect(() => {
    import(/* webpackMode: "eager" */ '../app').then((AppModule) => {
      setApp(() => AppModule.default);
    });
  }, []);

  return (
    <div>
      <Helmet>
        <title>Your title</title>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* ... other <head> things ... */}
      </Helmet>
      {App ? <App /> : <InitialLoadingState />}
    </div>
  );
}
```

```ts
// batfish.config.ts
import path from 'node:path';
import type { BatfishConfigInput } from '@israyyo/batfish';

export default function config(): BatfishConfigInput {
  return {
    webpack: {
      static: {
        ignore: path.join(import.meta.dirname, 'src/app.tsx')
      }
    }
  };
}
```

有时你完全不在意的静态 HTML 内容，只需要一个包含部分 `<head>` 内容与完全空白 `<body>` 的 HTML 外壳，待 JS 下载执行后再填充。
这正是 create-react-app 类应用的形式，可用于原型、内部工具等。

实现方式：

- 使用 [`webpack.static.stubComponents`] stub 主应用组件。
- 将 [`staticHtmlInlineDeferCss`] 设为 `false`，避免未样式化内容闪烁。

例如：

```tsx
// src/pages/index.tsx -- statically rendered page shell.
import React from 'react';
import { Helmet } from 'react-helmet';
import App from '../app';

export default function HomePage() {
  return (
    <div>
      <Helmet>
        <title>Your title</title>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* ... other <head> things ... */}
      </Helmet>
      <App />
    </div>
  );
}
```

```ts
// batfish.config.ts
import path from 'node:path';
import type { BatfishConfigInput } from '@israyyo/batfish';

export default function config(): BatfishConfigInput {
  return {
    webpack: {
      static: {
        stubComponents: [path.join(import.meta.dirname, 'src/app.tsx')]
      }
    }
  };
}
```

## 在 TSX 中使用 Markdown

除了 `.md` 页面文件，也可以在 JS/TypeScript 文件（包括 JSX/TSX）中使用 [jsxtreme-markdown](https://github.com/ohmyray/jsxtreme-markdown)。
它由 Babel 编译，因此浏览器 bundle 不需要包含 Markdown 解析器！

Batfish 将 [babel-plugin-transform-jsxtreme-markdown] 作为 `@israyyo/batfish/modules/md` 暴露。
这个（伪）模块的值是一个[标签模板](https://developer.mozilla.org/zh-CN/docs/Web/JavaScript/Reference/Template_literals#Tagged_template_literals)。
使用该标签的模板字符串会在编译期按 Markdown（jsxtreme-markdown，支持插值 JS 表达式与 JSX 元素）编译。

```tsx
import React from 'react';
import md from '@israyyo/batfish/modules/md';

export default function MyPage(props: { location?: string }) {
  const text = md`
    # A title

    This is a paragraph. Receives interpolated props, like this one:
    {{props.location}}.

    You can use interpolated {{<span className="foo">JSX elements</span>}},
    also.
  `;

  return (
    <div>
      {/* some fancy stuff */}
      {text}
      {/* some more fancy stuff */}
    </div>
  );
}
```

## 路由变化监听器

如需监听路由变化事件（例如添加页面加载动画），使用 [`route-change-listeners`] 模块。

## 分析 bundle

在 `build` 命令中配合 `--stats` 参数，Batfish 会输出 [Webpack 的 `stats.json`](https://webpack.js.org/api/stats/)，可用于分析 bundle 组成。

[webpack-bundle-analyzer](https://github.com/th0r/webpack-bundle-analyzer) 与 [webpack.github.io/analyse](https://webpack.github.io/analyse/) 是两个很适合可视化 `stats.json` 的工具。
Webpack 生态中还有其他类似工具。

## 页面级 CSS

大多数时候，应通过 [`stylesheets`] 配置项为站点添加 CSS。
但是，如果你添加了大量*并非广泛使用*的 CSS，可以选择按单个页面添加，而不是放进全站样式表。
Batfish 内置了这种方式。

如果在 [`pagesDirectory`] 中 `import` 一个 `.css` 文件，会得到一个 React 组件（无 props），可以直接在页面中渲染。
组件挂载时，样式表内容（经 PostCSS 与 [`postcss.plugins`] 处理）会插入到文档 `<head>` 的 `<style>` 标签中。
组件卸载时，该 `<style>` 标签会被移除。

与其他 React 组件一样，它只会进入使用它的页面的 JS bundle（除非在多个页面中使用）；静态渲染时也会被渲染进页面 HTML。
因此可以在需要时使用页面级 CSS。

示例：

```tsx
import React from 'react';
import SpecialStyles from './special-styles.css';

export default function SomePage() {
  return (
    <div>
      <SpecialStyles />
      <h1>Some page</h1>
      {/* ... */}
    </div>
  );
}
```

**如果对导入 `.css` 文件有自定义处理偏好，可以关闭此行为。**
将 [`pageSpecificCss`] 选项设为 `false`。

## 为 Markdown 页面生成目录

Markdown 页面的 front matter 会自动补充 `headings` 属性，包含 Markdown 文件中的标题信息。
（这是 [jsxtreme-markdown 的功能](https://github.com/ohmyray/jsxtreme-markdown/tree/master/packages/jsxtreme-markdown#headings)。）

你可以在 Markdown 包装组件中使用这些数据自动生成目录！
`headings` 是一个对象数组，每个对象包含：

- `text`：标题文本。
- `slug`：标题文本的 slug，与自动添加到标题元素的 `id` 属性对应。
  可用它生成 hash 链接，例如 ``<a href={`#${item.slug}`}>``。
- `level`：标题级别（1-6）。

使用 `filter`、`map` 等常规数组方法，将数据转换为所需的目录结构。
例如 [`examples/table-of-contents/`](../../examples/table-of-contents) 包含一个 Markdown 包装组件，只展示 2、3 级标题，并缩进 3 级标题。

[`route-change-listeners`]: /zh/batfish-modules/#route-change-listeners

[babel-plugin-transform-jsxtreme-markdown]: https://github.com/ohmyray/babel-plugin-transform-jsxtreme-markdown

[`stylesheets`]: /zh/configuration/#stylesheets

[`pagesdirectory`]: /zh/configuration/#pagesdirectory

[`postcss.plugins`]: /zh/configuration/#postcssplugins

[`production`]: /zh/configuration/#production

[`dataselectors`]: /zh/configuration/#dataselectors

[`spa`]: /zh/configuration/#spa

[react router]: https://reacttraining.com/react-router/

[nanorouter]: https://github.com/yoshuawuyts/nanorouter

[`webpack.static.ignore`]: /zh/configuration/#webpackstaticignore

[`webpack.static.stubcomponents`]: /zh/configuration/#webpackstaticstubcomponents

[`statichtmlinlinedefercss`]: /zh/configuration/#statichtmlinlinedefercss

[`pagespecificcss`]: /zh/configuration/#pagespecificcss
