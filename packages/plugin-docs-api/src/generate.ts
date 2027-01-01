import fs from 'node:fs';
import path from 'node:path';
import { loadDocumentationConfig } from './config.ts';
import { extractExportsFromSource } from './extract.ts';
import { renderPage } from './render.ts';
import type {
  ApiEntry,
  DocSectionDefinition,
  DocSourceConfig
} from './model.ts';

export interface GeneratedDocFile {
  relativePath: string;
  absolutePath: string;
  content: string;
  changed: boolean;
}

export interface GenerateDocsResult {
  files: GeneratedDocFile[];
  stale: string[];
}

interface SectionEntries {
  definition: DocSectionDefinition;
  entries: ApiEntry[];
}

function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n?/g, '\n');
}

function resolveEntrySelection(
  file: string,
  available: ApiEntry[],
  source: DocSourceConfig
): ApiEntry[] {
  if (!source.include) {
    return available.filter((entry) => !entry.internal);
  }

  const byName = new Map(available.map((entry) => [entry.exportName, entry]));
  const selected: ApiEntry[] = [];
  for (const name of source.include) {
    const entry = byName.get(name);
    if (!entry) {
      throw new Error(
        `${file}: exported symbol "${name}" was not found (available: ${Array.from(
          byName.keys()
        ).join(', ')})`
      );
    }
    if (entry.internal) {
      throw new Error(`${file}: exported symbol "${name}" is marked @internal`);
    }
    selected.push(entry);
  }
  return selected;
}

function collectSectionEntries(
  root: string,
  section: DocSectionDefinition
): ApiEntry[] {
  const entries: ApiEntry[] = [];
  for (const source of section.sources) {
    const absolutePath = path.resolve(root, source.file);
    const sourceText = fs.readFileSync(absolutePath, 'utf8');
    const extracted = extractExportsFromSource(source.file, sourceText);
    entries.push(...resolveEntrySelection(source.file, extracted, source));
  }
  return entries;
}

export function buildDocFiles(
  root: string,
  configPath: string = path.join(root, 'docs/documentation.yml')
): GeneratedDocFile[] {
  const config = loadDocumentationConfig(configPath);
  const files: GeneratedDocFile[] = [];

  for (const page of config.toc) {
    const sections: SectionEntries[] = page.sections.map((definition) => ({
      definition,
      entries: collectSectionEntries(root, definition)
    }));
    const content = normalizeLineEndings(renderPage(page, sections));
    const absolutePath = path.resolve(root, page.output);
    const existing = fs.existsSync(absolutePath)
      ? normalizeLineEndings(fs.readFileSync(absolutePath, 'utf8'))
      : '';
    files.push({
      relativePath: page.output,
      absolutePath,
      content,
      changed: existing !== content
    });
  }

  return files;
}

export function generateDocs(options: {
  root: string;
  configPath?: string;
  check?: boolean;
}): GenerateDocsResult {
  const files = buildDocFiles(options.root, options.configPath);
  const stale = files
    .filter((file) => file.changed)
    .map((file) => file.relativePath);

  if (options.check) {
    return { files, stale };
  }

  for (const file of files) {
    if (!file.changed) continue;
    fs.mkdirSync(path.dirname(file.absolutePath), { recursive: true });
    fs.writeFileSync(file.absolutePath, file.content);
  }

  return { files, stale };
}
