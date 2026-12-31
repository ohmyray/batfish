import {
  collectCompilerDependencies,
  createIncrementalBuildPlan
} from '../../../packages/core/src/cordis/helpers/build-incremental';

describe('createIncrementalBuildPlan', () => {
  test('returns a default plan when no previous build state exists', () => {
    expect(createIncrementalBuildPlan(undefined)).toEqual({
      upToDate: false,
      canDeferStatic: false,
      dependencies: []
    });
  });

  test('normalizes state and copies dependency paths', () => {
    const state = {
      upToDate: false,
      canDeferStatic: true,
      canReuseClient: true,
      clientCacheKey: 'client-key',
      dependencies: ['/tmp/a.ts', '/tmp/b.ts']
    };
    const plan = createIncrementalBuildPlan(state);
    expect(plan).toEqual({
      upToDate: false,
      canDeferStatic: true,
      reusableClientCacheKey: 'client-key',
      dependencies: ['/tmp/a.ts', '/tmp/b.ts']
    });
    expect(plan.dependencies).not.toBe(state.dependencies);
  });

  test('disables reusable client cache when webpackStats is enabled', () => {
    const plan = createIncrementalBuildPlan(
      {
        upToDate: false,
        canDeferStatic: false,
        canReuseClient: true,
        clientCacheKey: 'client-key',
        dependencies: []
      },
      { webpackStats: true }
    );
    expect(plan.reusableClientCacheKey).toBeUndefined();
  });

  test('omits client cache key unless allowed and present', () => {
    expect(
      createIncrementalBuildPlan({
        upToDate: false,
        canDeferStatic: false,
        canReuseClient: false,
        clientCacheKey: 'client-key',
        dependencies: []
      }).reusableClientCacheKey
    ).toBeUndefined();
    expect(
      createIncrementalBuildPlan({
        upToDate: false,
        canDeferStatic: false,
        canReuseClient: true,
        dependencies: []
      }).reusableClientCacheKey
    ).toBeUndefined();
  });

  test('preserves the up-to-date fast path flag', () => {
    expect(
      createIncrementalBuildPlan({
        upToDate: true,
        canDeferStatic: true,
        canReuseClient: false,
        dependencies: ['/tmp/a.ts']
      })
    ).toEqual({
      upToDate: true,
      canDeferStatic: true,
      dependencies: ['/tmp/a.ts']
    });
  });
});

describe('collectCompilerDependencies', () => {
  test('collects string dependency paths from all compiler sets', () => {
    const target = new Set<string>();
    collectCompilerDependencies(
      {
        compilation: {
          fileDependencies: new Set(['/tmp/a.ts', '', 123]),
          buildDependencies: ['/tmp/b.ts'],
          contextDependencies: new Set(['/tmp/context'])
        }
      } as any,
      target
    );
    expect([...target]).toEqual(['/tmp/a.ts', '/tmp/b.ts', '/tmp/context']);
  });

  test('ignores missing or non-iterable dependency collections', () => {
    const target = new Set<string>();
    collectCompilerDependencies({} as any, target);
    collectCompilerDependencies(
      {
        compilation: {
          fileDependencies: null,
          buildDependencies: 42,
          contextDependencies: undefined
        }
      } as any,
      target
    );
    expect([...target]).toEqual([]);
  });

  test('swallows errors from malformed stats', () => {
    const target = new Set<string>();
    const stats = {
      get compilation() {
        throw new Error('malformed');
      }
    } as any;
    expect(() => collectCompilerDependencies(stats, target)).not.toThrow();
  });
});
