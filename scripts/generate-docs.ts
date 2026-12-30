import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { generateDocs } from '../packages/plugin-docs-api/src/index.ts';

export {
  buildDocFiles,
  extractExportsFromSource,
  formatMarkdownText,
  generateDocs,
  parseJsDoc
} from '../packages/plugin-docs-api/src/index.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function generate(check = false): void {
  const result = generateDocs({ root, check });
  if (check) {
    if (result.stale.length > 0) {
      console.error(
        `${result.stale.join(
          ', '
        )} out of date. Run \`npm run build-docs\` and commit the result.`
      );
      process.exit(1);
    }
    return;
  }

  for (const file of result.files) {
    const lineCount = file.content.split('\n').length - 1;
    const status = file.changed ? 'Generated' : 'Unchanged';
    console.log(`${status} ${file.relativePath} (${lineCount} lines)`);
  }
}

const isMain =
  process.argv[1] !== undefined &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isMain) {
  generate(process.argv.includes('--check'));
}
