/**
 * CLI commands supported by the Batfish executable.
 */
export enum BatfishCommand {
  /** Start the development server with live reload. */
  Start = 'start',
  /** Build the production static site. */
  Build = 'build',
  /** Serve the already-built static site. */
  ServeStatic = 'serve-static',
  /** Write a `.babelrc` file from Batfish's Babel defaults. */
  WriteBabelrc = 'write-babelrc'
}

/**
 * Compilation targets understood by Batfish's Babel and Rspack configuration.
 */
export enum BatfishTarget {
  /** Target Node.js for static HTML rendering bundles. */
  Node = 'node',
  /** Target browsers for the client application bundle. */
  Browser = 'browser'
}

/**
 * Legacy `EventEmitter` event names emitted by the public Node API and CLI.
 */
export enum BatfishEvent {
  /** Emitted when a command fails. The listener receives an `Error`. */
  Error = 'error',
  /** Emitted for log messages produced by a command. */
  Notification = 'notification',
  /** Emitted with a {@link BatfishProgress} update while building. */
  Progress = 'progress',
  /** Emitted when a build completes successfully. */
  Done = 'done'
}

/**
 * Cordis lifecycle and transport event names emitted by the Batfish runtime.
 *
 * These names are also used to register typed Cordis listeners via `ctx.on`.
 */
export enum BatfishLifecycleEvent {
  /** A string notification intended for the CLI/log output. */
  Notification = 'batfish/notification',
  /** A progress update with percent, label, and completion state. */
  Progress = 'batfish/progress',
  /** An error raised during configuration, plugin loading, or execution. */
  Error = 'batfish/error',
  /** A command completed successfully. */
  Done = 'batfish/done',
  /** Fired after configuration and services are ready and before build work starts. */
  BuildBefore = 'batfish/build/before',
  /** Fired after the static site has been written and cleaned up. */
  BuildAfter = 'batfish/build/after',
  /** Fired when the development server is ready to serve the first compiled bundle. */
  StartReady = 'batfish/start/ready',
  /** Fired when a static or development HTTP server begins listening. */
  ServerListening = 'batfish/server/listening',
  /** Fired after `write-babelrc` writes the generated configuration file. */
  WriteBabelrc = 'batfish/write-babelrc'
}

/**
 * Canonical names used by the constructors in Batfish's `errorTypes` registry.
 */
export enum BatfishErrorType {
  /** Fatal configuration problem that prevents a command from running. */
  ConfigFatalError = 'ConfigFatalError',
  /** One or more configuration fields failed schema validation. */
  ConfigValidationError = 'ConfigValidationErrors',
  /** Rspack failed before producing usable compilation output. */
  WebpackFatalError = 'WebpackFatalError',
  /** Rspack reported compilation errors. */
  WebpackCompilationError = 'WebpackCompilationError',
  /** A page failed while being parsed or compiled for Node rendering. */
  WebpackNodeParseError = 'WebpackNodeParseError',
  /** Generated static rendering code threw while executing in Node. */
  WebpackNodeExecutionError = 'WebpackNodeExecutionError',
  /** PostCSS or stylesheet gathering failed. */
  CssCompilationError = 'CssCompilationError',
  /** YAML/TOML/JSON front matter could not be parsed. */
  FrontMatterError = 'FrontMatterError'
}
