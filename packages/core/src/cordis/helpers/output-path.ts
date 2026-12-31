import path from 'path';

/** Normalize an output file path to a forward-slash path relative to the output directory. */
export default function toOutputRelativePath(
  outDir: string,
  filePath: string
): string {
  return path
    .relative(outDir, path.resolve(outDir, filePath))
    .replace(/\\/g, '/');
}
