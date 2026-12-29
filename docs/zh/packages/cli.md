# @israyyo/batfish-cli

Batfish 的命令行接口实现。

## 用法

根包 `@israyyo/batfish` 暴露 `batfish` 可执行文件。本包包含 CLI 入口、参数解析器与 CLI 文档生成器。

```bash
batfish --help
batfish build
batfish start --port 8080
```

未传入 `--config` 时，CLI 会在 `process.cwd()` 中依次查找 `batfish.config.js`、`batfish.config.ts`、`batfish.config.mts`、`batfish.config.mjs` 或 `batfish.config.cjs`。

`parseCli` 作为公共 API 导出，可用于以编程方式复用与可执行文件一致的参数解析规则：

```ts
import { parseCli } from '@israyyo/batfish-cli';

const cli = parseCli(['build', '--production', '--stats']);
```

## 开发

在仓库根目录运行 `node ../../scripts/build.ts cli`，再运行 `npm run write-cli-doc` 刷新 `docs/cli.md`。来自 `@israyyo/batfish-core` 的命令模块采用延迟加载，以保持 `--help` 与 `--version` 的响应速度。
