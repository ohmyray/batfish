import { Service } from 'cordis';
import type { Context } from 'cordis';
import type {
  BatfishPerformanceBuildContext,
  BatfishPerformanceContract,
  BatfishPerformanceReport,
  BatfishPerformanceStage,
  BatfishPerformanceStageHandle,
  BatfishPerformanceStageInput,
  BatfishPerformanceStageStatus
} from '@israyyo/batfish-types';
import now from '../../shared/time/now';

function copyStage(stage: BatfishPerformanceStage): BatfishPerformanceStage {
  return {
    ...stage,
    ...(stage.metadata ? { metadata: { ...stage.metadata } } : {})
  };
}

/**
 * Built-in performance analysis plugin. Records stage timings from the build
 * orchestrator, computes slowest-stage summaries, and broadcasts a completed
 * report without owning build ordering or cache decisions.
 */
export default class PerformancePlugin
  extends Service
  implements BatfishPerformanceContract
{
  static inject = ['batfishConfig', 'batfishReporter', 'batfishEvents'];

  private readonly serviceContext: Context;
  private startedAt = now();
  private finishedAt: number | undefined;
  private completed = false;
  private finalizedReport: BatfishPerformanceReport | undefined;
  private context: BatfishPerformanceBuildContext | undefined;
  private stages: BatfishPerformanceStage[] = [];

  constructor(ctx: Context) {
    super(ctx, 'batfishPerformance');
    this.serviceContext = ctx;
  }

  beginBuild(context?: BatfishPerformanceBuildContext): void {
    this.startedAt = now();
    this.finishedAt = undefined;
    this.completed = false;
    this.finalizedReport = undefined;
    this.context = context ? { ...context } : undefined;
    this.stages = [];
  }

  startStage(name: string): BatfishPerformanceStageHandle {
    const startTime = now();
    let ended = false;
    return {
      end: (
        status: BatfishPerformanceStageStatus = 'completed',
        metadata?: Record<string, unknown>
      ) => {
        if (ended) {
          throw new Error(`Performance stage "${name}" has already ended`);
        }
        ended = true;
        return this.recordStage({
          name,
          durationMs: now() - startTime,
          status,
          ...(metadata ? { metadata } : {})
        });
      }
    };
  }

  async measureStage<T>(name: string, task: () => Promise<T> | T): Promise<T> {
    const handle = this.startStage(name);
    try {
      const result = await task();
      handle.end('completed');
      return result;
    } catch (error) {
      handle.end('failed');
      throw error;
    }
  }

  recordStage(input: BatfishPerformanceStageInput): BatfishPerformanceStage {
    const stage: BatfishPerformanceStage = {
      name: input.name,
      durationMs: Math.max(0, input.durationMs),
      status: input.status || 'completed',
      ...(input.metadata ? { metadata: { ...input.metadata } } : {})
    };
    this.stages.push(stage);
    return copyStage(stage);
  }

  getReport(): BatfishPerformanceReport {
    const endTime = this.finishedAt ?? now();
    const stages = this.stages.map(copyStage);
    const totalStageDurationMs = stages.reduce(
      (sum, stage) => sum + stage.durationMs,
      0
    );
    let slowestStage: BatfishPerformanceStage | undefined;
    for (const stage of stages) {
      if (!slowestStage || stage.durationMs > slowestStage.durationMs) {
        slowestStage = stage;
      }
    }
    return {
      startedAt: this.startedAt,
      ...(this.finishedAt !== undefined ? { finishedAt: this.finishedAt } : {}),
      durationMs: Math.max(0, endTime - this.startedAt),
      completed: this.completed,
      ...(this.context ? { context: { ...this.context } } : {}),
      stages,
      ...(slowestStage ? { slowestStage: copyStage(slowestStage) } : {}),
      totalStageDurationMs
    };
  }

  formatReport(report = this.getReport()): string {
    const details: string[] = [];
    if (report.context) {
      if (report.context.incremental !== undefined) {
        details.push(`incremental=${report.context.incremental}`);
      }
      if (report.context.production !== undefined) {
        details.push(`production=${report.context.production}`);
      }
    }
    const suffix = details.length > 0 ? ` (${details.join(', ')})` : '';
    const stageSummary =
      report.stages.length === 0
        ? 'none'
        : report.stages
            .map((stage) => {
              const share =
                report.totalStageDurationMs > 0
                  ? Math.round(
                      (stage.durationMs / report.totalStageDurationMs) * 100
                    )
                  : 0;
              return `${stage.name}=${stage.durationMs}ms(${share}%,${stage.status})`;
            })
            .join(', ');
    const slowest = report.slowestStage
      ? `; slowest ${report.slowestStage.name} (${report.slowestStage.durationMs}ms)`
      : '';
    return `Performance report: ${report.durationMs}ms total${suffix}${slowest}; stages: ${stageSummary}`;
  }

  async finishBuild(): Promise<BatfishPerformanceReport> {
    if (this.finalizedReport) return this.finalizedReport;
    if (this.finishedAt === undefined) this.finishedAt = now();
    this.completed = true;
    const report = this.getReport();
    this.finalizedReport = report;
    const { batfishConfig, batfishReporter, batfishEvents } =
      this.serviceContext;
    if (batfishConfig.config.verbose) {
      batfishReporter.notify(this.formatReport(report));
    }
    try {
      await batfishEvents.emit('batfish/perf/report', report);
    } catch {
      // Performance reporting must never turn a successful build into a
      // failure; observer errors are intentionally ignored.
    }
    return report;
  }
}
