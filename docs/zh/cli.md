# Batfish CLI

下面是 `batfish --help` 的输出：

```
Build websites with batfish.

Usage
  batfish <command> [options]

  You must provide a batfish configuration module, either with a
  batfish.config.* file in process.cwd() or with the --config option.

Commands
  start            Start a development server.
  build            Build the static site.
  serve-static     Serve the static site.
  write-babelrc    Write a .babelrc file that other processes,
                   like your test runner, can use.

Shared options
  -c, --config     Path to your configuration module. If omitted,
                   Batfish looks for batfish.config.js, .ts, .mts,
                   .mjs, or .cjs in process.cwd().
  -V, --verbose    Log extra stats.

start options
  --host [host]    Hostname or IP address for the server. Without a value,
                   listens on all interfaces.
  -p, --port       Server port. Default: 8080.
  --strictPort     Fail instead of selecting another port if the
                   preferred port is already in use.
  --open [path]    Open the local URL in the default browser once
                   the development server is ready. With a path, open
                   that page under the site base path.
  -i, --include    Build only the specified page(s). Value
                   is a glob relative to the root of your site.
  --production     Build as though for production.
  --no-clear       Do not clear the destination directory.
  -b, --browsers   A comma-separated browsers string
                   specifying the browsers you want to support
                   during this dev build. Or "false" if you
                   want to support all your production browsers.

build options
  -d, --debug      Build for debugging, not for production.
  --no-clear       Do not clear the destination directory.
  -s, --stats      Generate Rspack statistics.

serve-static options
  -p, --port       Server port. Default: 8080.
  --strictPort     Fail instead of selecting another port if the
                   preferred port is already in use.

write-babelrc options
  --target         "node" or "browser". Default: "node".
  --dir            Directory where .babelrc should be written.
                   Default: same directory as Batfish config.

Examples
  No options are required for any command.
    batfish start
    batfish build
    batfish serve-static
    batfish write-babelrc
  Build with your Batfish config in a special place.
    batfish build -c conf/bf.ts
  Start with an alternate port.
    batfish start -p 9966
  Start on a specific host.
    batfish start --host 127.0.0.1
  Fail if port 8080 is already in use instead of choosing another port.
    batfish start --strictPort
  Open a specific page when starting.
    batfish start --open /about/
  Start but only build the /about pages.
    batfish start -i about/**
  Start but only build the /about/history page.
    batfish start --include about/history
  Start and build only for Chrome 60+.
    batfish start --browsers "Chrome >= 60"
```

## 命令概览

| 命令 | 作用 |
| --- | --- |
| `batfish start` | 启动开发服务器并监听文件变化，持续重新构建。 |
| `batfish build` | 将站点构建为静态 HTML 与资源文件。 |
| `batfish serve-static` | 在本地托管已构建的静态站点。 |
| `batfish write-babelrc` | 生成供测试运行器等其他进程使用的 `.babelrc` 文件。 |

## 常用参数

- `-c, --config <path>`：指定 Batfish 配置模块路径。
- `--host [host]`：指定开发服务器监听的主机名或 IP 地址；不传值时监听所有接口。
- `-p, --port <port>`：指定开发服务器或静态服务器端口，默认 `8080`；设为 `0` 时由操作系统自动分配可用端口。
- `--strictPort`：首选端口被占用时直接报错，而不是自动改用其他端口；适用于 `start` 与 `serve-static`。也可用 `--no-strict-port` 或 `--strictPort=false` 关闭配置文件中的设置。
- `--open [path]`：开发服务器就绪后，在默认浏览器中打开本地访问地址；可选 `path` 会相对于站点 `base` 路径打开指定页面。
- `-i, --include <glob>`：仅构建匹配的页面，通常用于加快开发构建。
- `-b, --browsers <query>`：指定开发构建支持的浏览器范围。
- `-d, --debug`：以调试模式构建，而非生产优化模式。
- `-s, --stats`：生成 Rspack 构建统计信息。
- `--no-clear`：构建前不清空输出目录。
- `-V, --verbose`：输出额外统计信息。
