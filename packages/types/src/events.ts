/** Callback invoked for each human-readable log message. */
export type BatfishNotificationHandler = (message: string) => void;

/** Callback invoked when a Batfish command encounters an error. */
export type BatfishErrorHandler = (error: unknown) => void;

/** Progress snapshot reported while a build or development startup runs. */
export interface BatfishProgress {
  /** Completion percentage from 0 to 100. */
  percent: number;
  /** Short description of the current phase. */
  label: string;
  /** Whether this update represents final completion. */
  done?: boolean;
}

/** Payload map for legacy `EventEmitter` events emitted by the Node API. */
export interface BatfishLegacyEventMap {
  error: unknown;
  notification: string;
  progress: BatfishProgress;
  done: undefined;
}

/** Payload map for typed Cordis events emitted by the Batfish runtime. */
export interface BatfishCordisEventMap {
  'batfish/notification': string;
  'batfish/progress': BatfishProgress;
  'batfish/error': unknown;
  'batfish/done': undefined;
  'batfish/build/before': import('./config').BatfishConfig;
  'batfish/build/after': import('./config').BatfishConfig;
  'batfish/start/ready': number;
  'batfish/server/listening': number;
  'batfish/write-babelrc': string;
  'batfish/reload': import('./config').BatfishReloadEvent;
  'batfish/watch/first-compile': undefined;
  'batfish/webpack/client-config': any;
  'batfish/webpack/static-config': any;
  'batfish/css/before': import('./config').BatfishConfig;
  'batfish/css/after': string | undefined;
  'batfish/html/before': import('./config').BatfishConfig;
  'batfish/html/after': import('./config').BatfishConfig;
}
