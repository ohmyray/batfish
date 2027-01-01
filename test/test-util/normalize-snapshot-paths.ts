import { slash } from '../../packages/core/src/shared/utils/normalize-path';

function normalizeSnapshotPaths(value: any): any {
  if (typeof value === 'string') {
    return slash(value);
  }
  if (Array.isArray(value)) {
    return value.map(normalizeSnapshotPaths);
  }
  if (
    value &&
    typeof value === 'object' &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        normalizeSnapshotPaths(entry)
      ])
    );
  }
  return value;
}

// Replace platform-specific path separators in snapshot values so snapshots
// are identical on Windows and macOS.
export default normalizeSnapshotPaths;
