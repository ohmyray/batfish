import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type DocsFramework = 'react' | 'vue';

export interface ScaffoldDocsOptions {
  /** Directory where the documentation site will be created. */
  targetDir: string;
  /** npm package name. Defaults to a sanitized version of the directory name. */
  projectName?: string;
  /** Site title shown in the header and document title. */
  siteTitle?: string;
  /** Batfish version range written to package.json. Defaults to the current version. */
  batfishVersion?: string;
  /** UI framework used by the generated docs starter. Defaults to `react`. */
  framework?: DocsFramework;
}

export interface ScaffoldDocsResult {
  targetDir: string;
  framework: DocsFramework;
  projectName: string;
  siteTitle: string;
  files: string[];
}

const packageRoot = fileURLToPath(new URL('..', import.meta.url));
const templateDirs: Record<DocsFramework, string> = {
  react: path.join(packageRoot, 'template', 'docs'),
  vue: path.join(packageRoot, 'template', 'vue-docs')
};

const GITIGNORE_CONTENT = [
  'node_modules',
  '_batfish_site',
  '.env.local',
  '.env.*.local',
  '.DS_Store',
  ''
].join('\n');

function readOwnVersion(): string {
  const packageJsonPath = path.join(packageRoot, 'package.json');
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  return packageJson.version;
}

export function toPackageName(input: string): string {
  const name = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[._-]+|[._-]+$/g, '');
  return name || 'batfish-docs';
}

export function toSiteTitle(input: string): string {
  const words = input.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!words) return 'Batfish Docs';
  return words.replace(/(^|\s)([a-z])/g, (_match, prefix, letter) => {
    return `${prefix}${letter.toUpperCase()}`;
  });
}

function replaceTemplateTokens(
  content: string,
  tokens: Record<string, string>
): string {
  let result = content;
  for (const [token, value] of Object.entries(tokens)) {
    result = result.split(`{{${token}}}`).join(value);
  }
  return result;
}

function listTemplateFiles(directory: string, prefix = ''): string[] {
  const files: string[] = [];
  const entries = fs
    .readdirSync(directory, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const relativePath = prefix
      ? path.posix.join(prefix, entry.name)
      : entry.name;
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...listTemplateFiles(absolutePath, relativePath));
    } else if (entry.isFile()) {
      files.push(relativePath);
    }
  }
  return files;
}

export function scaffoldDocsProject(
  options: ScaffoldDocsOptions
): ScaffoldDocsResult {
  const targetDir = path.resolve(options.targetDir);
  const framework = options.framework || 'react';
  const templateDir = templateDirs[framework];
  if (!templateDir || !fs.existsSync(templateDir)) {
    throw new Error(
      `Template directory not found for framework: ${String(framework)}`
    );
  }

  if (fs.existsSync(targetDir)) {
    const stat = fs.statSync(targetDir);
    if (!stat.isDirectory()) {
      throw new Error(`Target path is not a directory: ${targetDir}`);
    }
    if (fs.readdirSync(targetDir).length > 0) {
      throw new Error(`Target directory is not empty: ${targetDir}`);
    }
  }

  const directoryName = path.basename(targetDir);
  const projectName = toPackageName(options.projectName || directoryName);
  const siteTitle = (options.siteTitle || toSiteTitle(directoryName))
    .replace(/[\r\n]+/g, ' ')
    .trim();
  const batfishVersion = options.batfishVersion || readOwnVersion();
  // Keep the generated string literal safe inside both JSX and Vue SFC
  // <script> blocks, where a literal `</script>` would close the block early.
  const siteTitleJs = JSON.stringify(siteTitle || 'Batfish Docs')
    .slice(1, -1)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  const tokens = {
    projectName,
    siteTitle,
    siteTitleJs,
    batfishVersion
  };

  fs.mkdirSync(targetDir, { recursive: true });
  const templateFiles = listTemplateFiles(templateDir);
  const files = ['.gitignore', ...templateFiles];

  const tokenPlaceholders = Object.keys(tokens).map((token) => `{{${token}}}`);
  for (const relativePath of templateFiles) {
    const sourcePath = path.join(templateDir, ...relativePath.split('/'));
    const destinationPath = path.join(targetDir, ...relativePath.split('/'));
    const source = fs.readFileSync(sourcePath);
    const content = source.toString('utf8');
    // Copy files byte-for-byte unless they contain template tokens, so
    // binary assets such as favicon.ico are not corrupted by UTF-8 decoding.
    const output = tokenPlaceholders.some((placeholder) =>
      content.includes(placeholder)
    )
      ? Buffer.from(replaceTemplateTokens(content, tokens), 'utf8')
      : source;
    fs.mkdirSync(path.dirname(destinationPath), { recursive: true });
    fs.writeFileSync(destinationPath, output);
  }

  fs.writeFileSync(
    path.join(targetDir, '.gitignore'),
    GITIGNORE_CONTENT,
    'utf8'
  );

  return { targetDir, framework, projectName, siteTitle, files };
}
