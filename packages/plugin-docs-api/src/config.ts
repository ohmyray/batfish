import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type {
  DocPageDefinition,
  DocSectionDefinition,
  DocSourceConfig,
  DocumentationConfig
} from './model.ts';

const require = createRequire(import.meta.url);
const yaml = require('js-yaml') as { load(source: string): unknown };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function requireString(
  value: unknown,
  label: string,
  filePath: string
): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(
      `Invalid documentation config ${filePath}: ${label} must be a non-empty string`
    );
  }
  return value.trim();
}

function optionalString(
  value: unknown,
  label: string,
  filePath: string
): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') {
    throw new Error(
      `Invalid documentation config ${filePath}: ${label} must be a string`
    );
  }
  return value.trim() || undefined;
}

function normalizeSource(
  value: unknown,
  label: string,
  filePath: string
): DocSourceConfig {
  if (typeof value === 'string') {
    return { file: requireString(value, label, filePath) };
  }
  if (!isRecord(value)) {
    throw new Error(
      `Invalid documentation config ${filePath}: ${label} must be a path or an object with "file"`
    );
  }
  const file = requireString(value.file, `${label}.file`, filePath);
  let include: string[] | undefined;
  if (value.include !== undefined) {
    if (!Array.isArray(value.include)) {
      throw new Error(
        `Invalid documentation config ${filePath}: ${label}.include must be an array of export names`
      );
    }
    include = value.include.map((item, index) =>
      requireString(item, `${label}.include[${index}]`, filePath)
    );
  }
  return { file, include };
}

function normalizeSources(
  value: unknown,
  label: string,
  filePath: string
): DocSourceConfig[] {
  if (Array.isArray(value)) {
    return value.map((item, index) =>
      normalizeSource(item, `${label}[${index}]`, filePath)
    );
  }
  return [normalizeSource(value, label, filePath)];
}

function normalizeSection(
  value: unknown,
  label: string,
  filePath: string
): DocSectionDefinition {
  if (!isRecord(value)) {
    throw new Error(
      `Invalid documentation config ${filePath}: ${label} must be an object`
    );
  }
  const title = requireString(value.title, `${label}.title`, filePath);
  const description = optionalString(
    value.description,
    `${label}.description`,
    filePath
  );
  if (value.source === undefined) {
    throw new Error(
      `Invalid documentation config ${filePath}: ${label}.source is required`
    );
  }
  const sources = normalizeSources(value.source, `${label}.source`, filePath);
  return { title, description, sources };
}

function normalizePage(
  value: unknown,
  label: string,
  filePath: string
): DocPageDefinition {
  if (!isRecord(value)) {
    throw new Error(
      `Invalid documentation config ${filePath}: ${label} must be an object`
    );
  }
  const name = requireString(value.name, `${label}.name`, filePath);
  const page =
    optionalString(value.page, `${label}.page`, filePath) ||
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  // Normalize Windows separators so generated paths, duplicate detection, and
  // staleness messages are stable across operating systems.
  const output = requireString(
    value.output,
    `${label}.output`,
    filePath
  ).replace(/\\/g, '/');
  if (
    path.posix.isAbsolute(output) ||
    path.win32.isAbsolute(output) ||
    /^[a-zA-Z]:/.test(output) ||
    output.split('/').includes('..')
  ) {
    throw new Error(
      `Invalid documentation config ${filePath}: ${label}.output must be a relative path inside the repository`
    );
  }
  const description = optionalString(
    value.description,
    `${label}.description`,
    filePath
  );
  if (!Array.isArray(value.sections) || value.sections.length === 0) {
    throw new Error(
      `Invalid documentation config ${filePath}: ${label}.sections must be a non-empty array`
    );
  }
  const sections = value.sections.map((item, index) =>
    normalizeSection(item, `${label}.sections[${index}]`, filePath)
  );
  return { name, page, output, description, sections };
}

export function loadDocumentationConfig(
  configPath: string
): DocumentationConfig {
  const source = fs.readFileSync(configPath, 'utf8');
  let parsed: unknown;
  try {
    parsed = yaml.load(source);
  } catch (error) {
    throw new Error(
      `Failed to parse documentation config ${configPath}: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
  if (!isRecord(parsed) || !Array.isArray(parsed.toc)) {
    throw new Error(
      `Invalid documentation config ${configPath}: expected a top-level "toc" array`
    );
  }
  const toc = parsed.toc.map((item, index) =>
    normalizePage(item, `toc[${index}]`, configPath)
  );
  const outputs = new Set<string>();
  for (const page of toc) {
    if (outputs.has(page.output)) {
      throw new Error(
        `Invalid documentation config ${configPath}: duplicate output ${page.output}`
      );
    }
    outputs.add(page.output);
  }
  return { toc };
}
