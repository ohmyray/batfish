# Node API

以下所有函数都接受两个可选参数：

- `batfishConfig`：`BatfishConfigInput` 对象。参见 [`docs/zh/configuration.md`](/zh/configuration/)。
- `projectDirectory`：项目根目录的绝对路径。
  它用于推导部分配置默认值。
  例如，默认 [`pagesDirectory`] 为 `{projectDirectory}/src/pages`。
  默认值为 `process.cwd()`。

## start

```
start(batfishConfig?: BatfishConfigInput, projectDirectory?: string): BatfishEventEmitter
```

启动开发服务器。

返回一个 EventEmitter，可触发以下事件。
返回的 emitter 还附带 `app`（底层 Cordis `BatfishApp`）、`ctx`（`app.ctx` 别名）与 `dispose()`（`app.dispose()` 别名）。

- `notification`：监听器会收到字符串消息。
  也就是 CLI 记录的消息。
- `error`：监听器会收到错误对象。

## build

```
build(batfishConfig?: BatfishConfigInput, projectDirectory?: string): BatfishEventEmitter
```

构建静态站点。

返回一个 EventEmitter，可触发以下事件：

- `done`：构建完成时触发。
- `notification`：监听器会收到字符串消息。
  也就是 CLI 记录的消息。
- `error`：监听器会收到错误对象。
返回的 emitter 同 `start()` 一样暴露 `app`、`ctx` 与 `dispose()`。

## serveStatic

```
serveStatic(batfishConfig?: BatfishConfigInput, projectDirectory?: string): BatfishEventEmitter
```

托管静态站点。

返回一个 EventEmitter，可触发以下事件：

- `notification`：监听器会收到字符串消息。
  也就是 CLI 记录的消息。
- `error`：监听器会收到错误对象。
返回的 emitter 同 `start()` 一样暴露 `app`、`ctx` 与 `dispose()`。

## writeBabelrc

```
writeBabelrc(batfishConfig?: BatfishConfigInput, options?: {
  outputDirectory: string,
  target?: BatfishTarget | 'browser' | 'node'
}): Promise<string>
```

基于 Batfish 的 Babel 默认配置与 Batfish 配置文件写出 `.babelrc` 文件。
该 `.babelrc` 可供其他运行 Babel 的进程使用，帮助它们理解你为 Batfish 编写的源文件（这些文件最终会经过 Rspack 处理）。
例如，在运行针对客户端 JS 的 Vitest 测试前生成 `.babelrc`，让 Vitest 能理解与 Batfish、Rspack 相同的文件。

`options.outputDirectory` 默认为 Batfish 配置文件所在目录。

`options.target` 默认为 `'node'`。

## createApp

```
createApp(options: BatfishAppOptions): BatfishApp
```

直接创建 Batfish Cordis 应用。
返回的应用暴露 Cordis `ctx`、兼容旧版的 `emitter`、校验后的 `configService`、`ready` Promise 以及 `dispose()` 方法。
当你希望组合 Cordis 插件、订阅带类型约束的生命周期事件，或以编程方式管理开发服务器生命周期时，可以使用这个 API。
`start()`、`build()` 等命令辅助函数返回的 emitter 同样通过 `app`、`ctx`、`dispose()` 暴露背后的 Cordis 应用；需要直接控制时使用 `createCommandEmitter()`。

```ts
import batfish from '@israyyo/batfish';

const app = batfish.createApp({
  command: 'build',
  rawConfig: { production: true },
  plugins: [
    {
      name: 'log-config',
      inject: ['batfishConfig'],
      apply(ctx) {
        console.log(ctx.batfishConfig.outputDirectory);
      }
    }
  ]
});
await app.ready;
await app.dispose();
```

[`pagesdirectory`]: /zh/configuration/#pagesdirectory
