/** Rspack multi-compiler stats object consumed by Batfish. */
export interface BatfishCompilerStats {
  /** Compilation start timestamp in milliseconds. */
  startTime: number;
  /** Compilation end timestamp in milliseconds. */
  endTime: number;
  /** Compilation hash, when provided by the compiler. */
  hash?: string;
  /** Underlying Rspack compilation object. */
  compilation?: any;
  /** Serialize stats into a JSON-compatible object. */
  toJson: (options?: any) => any;
  /** Serialize stats into a string. */
  toString: (options?: any) => string;
  /** Whether the compilation produced errors. */
  hasErrors: () => boolean;
}

/** Entry emitted into `assets.json` by Batfish's asset manifest plugin. */
export interface BatfishAssetEntry {
  /** JavaScript asset filename relative to the assets directory. */
  js?: string;
  /** CSS asset filename relative to the assets directory. */
  css?: string;
  [key: string]: string | undefined;
}

/** Asset manifest written by the client build. */
export interface BatfishAssetManifest {
  app?: BatfishAssetEntry;
  vendor?: BatfishAssetEntry;
  [entry: string]: BatfishAssetEntry | undefined;
}

/** Typed view of the generated Rspack client asset manifest. */
export type BatfishAssets = BatfishAssetManifest;
