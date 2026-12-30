import fs from 'node:fs';
import path from 'node:path';
import { extractExportsFromSource } from '@israyyo/batfish-plugin-docs-api';
import type { ApiEntry } from '@israyyo/batfish-plugin-docs-api';

export const EXAMPLE_SOURCE_FILE = 'src/lib/notifications.ts';

export interface ParsedApiData {
  file: string;
  source: string;
  entries: ApiEntry[];
}

/**
 * Build-time data selector: extract API entries from the example's source
 * comments and pass them to the parser inspector page as JSON.
 */
export function selectParsedApi(root: string): ParsedApiData {
  const absolutePath = path.join(root, EXAMPLE_SOURCE_FILE);
  const source = fs.readFileSync(absolutePath, 'utf8');
  return {
    file: EXAMPLE_SOURCE_FILE,
    source,
    entries: extractExportsFromSource(EXAMPLE_SOURCE_FILE, source)
  };
}
