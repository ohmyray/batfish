# 常见问题

## 为什么不用 Rspack loader 直接对 CSS `import` 或 `require`？

我们发现，通过现有 Rspack 模式让 CSS 按期望方式工作（同时支持开发服务器与静态构建）既混乱又容易出错，而且速度较慢，因此这一部分构建选择了绕开 Rspack。
不过你仍然可以通过 [`webpack.loaders`] 与 [`webpack.plugins`] 配置项，按自己的喜好添加 Rspack loader 与插件来实现。

## 为什么不用 CSS-in-JS 方案？

如果你愿意，当然可以使用！
只需引入相应的工具与插件即可。

我们发现坚持使用传统 CSS 能更好地完成所需优化，因此 Batfish 内置了针对这一场景的优化系统。

## 如何在 Markdown 文件中使用全局常量？

在每个 Markdown 文件中，都可以用 front matter 数组 `prependJs` 指定要添加到编译后 JS 文件开头的代码行。
你可以在这里 `import` 常量，它们将可在 Markdown 内的插值 JS 表达式中使用。

```markdown
---
prependJs:
  - "import constants from '../constants'"
---

Favorite color: {{ constants.FAVORITE_COLOR }}.
```

## 如何导出 Batfish 生成的 Babel 配置？

Batfish 会生成一份 Babel 配置，将其默认值与你的 [`babel.plugins`] 和 [`babel.presets`] 选项合并。
如果需要测试依赖这份配置中转换规则的客户端 JavaScript，可以生成供测试运行器读取的 `.babelrc` 文件。

```
batfish write-babelrc
```

上面的命令会在 Batfish 配置文件所在目录写出 `.babelrc`。
之后 Vitest 或 Jest 等测试运行器就可以读取该文件并正确转换源码。

关于 `write-babelrc` 的更多选项，可运行 `batfish --help`。

## 依赖需要编译时，如何让它们经过 Babel？

使用 [`babel.include`] 选项指向需要编译的 npm 包。

例如，如果想使用 [p-queue](https://github.com/sindresorhus/p-queue)（其中包含 `class`、箭头函数等 ES2015 语法，发布时并没有编译为 ES5），请在配置中添加：

```ts
export default function config(): BatfishConfigInput {
  return {
    babel: {
      include: ['p-queue']
    }
  };
}
```

## 如果想用 React Router 替代 Batfish 路由怎么办？

如果只是想在 Batfish 页面中*嵌套*一个 React Router 实例，完全可以！
例如，当详情页不应该被静态渲染成大量 HTML 页面，而是希望在客户端请求 API 后生成时（`/dogs` 列出所有狗，`/dogs/paul`、`/dogs/dave`、`/dogs/*` 等是具体详情），这会很有用。
实现方式参见[“页面内路由”](/zh/advanced-usage/#页面内路由)。

如果完全不想使用 Batfish 路由（例如没有路由，或全部交给 React Router 处理），请在配置中设置 `spa: true`。更多信息参见 [`spa`] 选项。

[`webpack.loaders`]: /zh/configuration/#webpackloaders

[`webpack.plugins`]: /zh/configuration/#webpackplugins

[`markdownoptions`]: /zh/configuration/#markdownoptions

[`babel.plugins`]: /zh/configuration/#babelplugins

[`babel.presets`]: /zh/configuration/#babelpresets

[`babel.include`]: /zh/configuration/#babelinclude

[`spa`]: /zh/configuration/#spa
