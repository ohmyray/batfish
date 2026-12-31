import path from 'path';

/** Normalize an output file path to a forward-slash path relative to the output directory. */
export default function toOutputRelativePath(
  outputDirectory: string,
  filePath: string
): string {
  return path
    .relative(outputDirectory, path.resolve(outputDirectory, filePath))
    .replace(/\\/g, '/');
}
