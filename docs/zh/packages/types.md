# @israyyo/batfish-types

Batfish 共享的 TypeScript 类型、枚举、常量与事件契约。

## 安装

```bash
npm install @israyyo/batfish-types
```

## 导出内容

- 运行时枚举：`BatfishCommand`、`BatfishTarget`、`BatfishEvent`、`BatfishLifecycleEvent`、`BatfishErrorType`。
- 运行时常量：`constants`（默认导出与命名导出）、`INLINE_CSS_MARKER`、`BATFISH_CSS_BASENAME`、`STATS_BASENAME`、`DATA_DIRECTORY`、`PAGE_EXT_GLOB`。
- 仅类型导出：配置、页面、编译器资源、Cordis 服务契约、应用句柄、事件与 CLI 参数。

```ts
import {
  BatfishCommand,
  BatfishEvent,
  constants,
  type BatfishConfig,
  type BatfishConfigInput
} from '@israyyo/batfish-types';

const input: BatfishConfigInput = { production: true };
const command: BatfishCommand = BatfishCommand.Build;
```

完整 API 参考请查看 [`docs/zh/api/types.md`](/zh/api/types/)。

## 开发

修改 `src` 下文件后，在仓库根目录运行 `npm run build-docs`；如果只需构建本包，可运行 `node ../../scripts/build.ts types`。
