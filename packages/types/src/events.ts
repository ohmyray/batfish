import type { BatfishConfig, BatfishReloadEvent } from './config';
import type {
  BatfishHtmlBuildResult,
  BatfishOptimizeOptions,
  BatfishOptimizeResult,
  BatfishPluginDescriptor
} from './services';

/** Live plugin registry change notification for `batfish/plugins/change`. */
export interface BatfishPluginsChangeEvent {
  /** Whether the plugin was added, changed state/config, or removed. */
  action: 'added' | 'updated' | 'removed';
  /** Descriptor snapshot at the time of the change. */
  plugin: BatfishPluginDescriptor;
}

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
  'batfish/plugins/change': BatfishPluginsChangeEvent;
  'batfish/reload': import('./config').BatfishReloadEvent;
  'batfish/watch/first-compile': undefined;
  'batfish/webpack/client-config': any;
  'batfish/webpack/static-config': any;
  'batfish/css/before': import('./config').BatfishConfig;
  'batfish/css/after': string | undefined;
  'batfish/html/before': import('./config').BatfishConfig;
  'batfish/html/after': import('./config').BatfishConfig;
}

/**
 * Signatures for typed Cordis lifecycle events emitted by the Batfish runtime.
 * This is the single source of truth used by Cordis context augmentation and
 * the typed `batfishEvents` event bus.
 */
export interface BatfishCordisEventSignatures {
  'batfish/notification'(message: string): void;
  'batfish/progress'(update: BatfishProgress): void;
  'batfish/error'(error: unknown): void;
  'batfish/done'(): void;
  'batfish/content/before'(config: BatfishConfig): void;
  'batfish/content/after'(config: BatfishConfig): void;
  'batfish/build/before'(config: BatfishConfig): void;
  'batfish/build/after'(config: BatfishConfig): void;
  'batfish/start/ready'(port: number): void;
  'batfish/server/listening'(port: number): void;
  'batfish/write-babelrc'(filepath: string): void;
  'batfish/plugins/change'(event: BatfishPluginsChangeEvent): void;
  'batfish/reload'(event: BatfishReloadEvent): void;
  'batfish/watch/first-compile'(): void;
  'batfish/webpack/client-config'(
    config: any,
    batfishConfig: BatfishConfig
  ): void;
  'batfish/webpack/static-config'(
    config: any,
    batfishConfig: BatfishConfig
  ): void;
  'batfish/css/before'(batfishConfig: BatfishConfig): void;
  'batfish/css/after'(
    filename: string | undefined,
    batfishConfig: BatfishConfig
  ): void;
  'batfish/html/before'(batfishConfig: BatfishConfig): void;
  'batfish/html/after'(batfishConfig: BatfishConfig): void;
  'batfish/render/before'(
    batfishConfig: BatfishConfig,
    cssFilename?: string
  ): void;
  'batfish/render/after'(
    batfishConfig: BatfishConfig,
    result?: BatfishHtmlBuildResult
  ): void;
  'batfish/eco/before'(batfishConfig: BatfishConfig): void;
  'batfish/eco/after'(batfishConfig: BatfishConfig): void;
  'batfish/optimize/before'(options: BatfishOptimizeOptions): void;
  'batfish/optimize/after'(
    options: BatfishOptimizeOptions,
    result?: BatfishOptimizeResult
  ): void;
}

/** Event name union for known Batfish lifecycle events. */
export type BatfishEventName = keyof BatfishCordisEventSignatures;

/** Resolved argument tuple for a known lifecycle event, or `any[]` for extensions. */
export type BatfishEventArgs<E extends string> = E extends BatfishEventName
  ? Parameters<BatfishCordisEventSignatures[E]>
  : any[];

/** Handler type inferred from a known lifecycle event's signature. */
export type BatfishEventHandler<E extends string> = (
  ...args: BatfishEventArgs<E>
) => any;
