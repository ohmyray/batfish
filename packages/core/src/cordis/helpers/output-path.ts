import path from 'path';
import { slash } from '../../shared/utils/normalize-path';

/** Normalize an output file path to a forward-slash path relative to the output directory. */
export default function toOutputRelativePath(
  outDir: string,
  filePath: string
): string {
  return slash(path.relative(outDir, path.resolve(outDir, filePath)));
}
