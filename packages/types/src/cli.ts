/** Typed flags produced by the Batfish CLI argument parser. */
export interface BatfishCliFlags {
  /** Path to the Batfish configuration module. */
  config?: string;
  /** Enable verbose output. */
  verbose: boolean;
  /** Enable Rspack stats output for builds. */
  stats: boolean;
  /** Enable debug mode. */
  debug: boolean;
  /** Development server hostname or IP address. */
  host?: string;
  /** Preferred development server port. */
  port?: number;
  /** Fail instead of selecting another port when the preferred port is in use. */
  strictPort?: boolean;
  /** Open the local development URL in the default browser when ready, optionally at a site-relative path. */
  open?: boolean | string;
  /** Babel target for `write-babelrc`. */
  target?: string;
  /** Output directory for `write-babelrc`. */
  dir?: string;
  /** Page glob(s) to include during `start`. */
  include?: string | string[];
  /** Browserslist override for development. */
  browsers?: string | false;
  /** Force production mode. */
  production?: boolean;
  /** Whether the output directory should be cleared. */
  clear?: boolean;
  /** Allow arbitrary additional flags parsed from the command line. */
  [flag: string]: unknown;
}

/** Result of parsing `process.argv` style arguments. */
export interface BatfishParsedCliArgs {
  /** Positional command and arguments. */
  input: string[];
  /** Parsed flags keyed by camelCase name. */
  flags: BatfishCliFlags;
}

/** Metadata describing a supported CLI flag. */
export interface BatfishCliFlagDefinition {
  /** Value type expected by the flag. */
  type: 'string' | 'number' | 'boolean';
  /** Single-letter alias. */
  alias?: string;
}
