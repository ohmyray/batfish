# The Batfish CLI

The following is output by `batfish --help`:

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
