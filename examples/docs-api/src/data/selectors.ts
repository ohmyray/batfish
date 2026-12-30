import fs from 'node:fs';
import path from 'node:path';
import { extractExportsFromSource } from '@israyyo/batfish-plugin-docs-api';
import type { ApiEntry } from '@israyyo/batfish-plugin-docs-api';

export const EXAMPLE_SOURCE_FILE = 'src/lib/notifications.ts';
export const HTTP_SDK_DIRECTORY = 'src/lib/http-sdk';

export interface ParsedApiData {
  file: string;
  source: string;
  entries: ApiEntry[];
}

export interface ParsedHttpSdkData {
  directory: string;
  files: ParsedApiData[];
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

/**
 * Build-time data selector: walk every TypeScript module in the multi-file
 * HTTP SDK and extract its documented exports file by file.
 */
export function selectHttpSdkApi(root: string): ParsedHttpSdkData {
  const absoluteDirectory = path.join(root, HTTP_SDK_DIRECTORY);
  const files = listTypeScriptFiles(absoluteDirectory)
    .sort()
    .map((absolutePath) => {
      const file = path.relative(root, absolutePath).split(path.sep).join('/');
      const source = fs.readFileSync(absolutePath, 'utf8');
      return {
        file,
        source,
        entries: extractExportsFromSource(file, source)
      };
    });
  return { directory: HTTP_SDK_DIRECTORY, files };
}

function listTypeScriptFiles(directory: string): string[] {
  const result: string[] = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      result.push(...listTypeScriptFiles(absolutePath));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      result.push(absolutePath);
    }
  }
  return result;
}
