import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeSearchIndex } from './docs-site-search.ts';

interface DocPageEntry {
  source: string;
  target: string;
  title: string;
  description: string;
  replaceHeading?: [RegExp, string];
}

const defaultRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
);

const pages: DocPageEntry[] = [
  {
    source: 'README.md',
    target: 'overview.md',
    title: 'Overview',
    description:
      'Install Batfish, create pages, configure routing and Markdown, and learn how the static-site generator works.',
    replaceHeading: [/^# Batfish[ \t]*$/m, '# Overview']
  },
  {
    source: 'docs/configuration.md',
    target: 'configuration.md',
    title: 'Configuration',
    description:
      'Reference for every Batfish configuration option, including pages, stylesheets, Babel, Rspack, and plugins.'
  },
  {
    source: 'docs/cli.md',
    target: 'cli.md',
    title: 'CLI reference',
    description:
      'Commands, options, and examples for the Batfish command-line interface.'
  },
  {
    source: 'docs/advanced-usage.md',
    target: 'advanced-usage.md',
    title: 'Advanced usage',
    description:
      'Use Markdown wrappers, JSX interpolation, injected data, routing helpers, and page-specific styles in Batfish.'
  },
  {
    source: 'docs/batfish-modules.md',
    target: 'batfish-modules.md',
    title: 'Batfish modules',
    description:
      'Generated reference for Batfish browser modules, runtime paths, and inline script helpers.'
  },
  {
    source: 'docs/node-api.md',
    target: 'node-api.md',
    title: 'Node API',
    description:
      'Generated reference for Batfish programmatic Node APIs, Cordis applications, and CLI helpers.'
  },
  {
    source: 'docs/architecture.md',
    target: 'architecture.md',
    title: 'Architecture',
    description:
      'The Batfish monorepo package graph, Cordis plugin runtime, build pipeline, and static rendering architecture.'
  },
  {
    source: 'docs/q-and-a.md',
    target: 'q-and-a.md',
    title: 'Q & A',
    description:
      'Answers to common questions about Batfish pages, routing, data injection, and configuration.'
  },
  {
    source: 'docs/api/types.md',
    target: 'api/types.md',
    title: 'Batfish Types API',
    description:
      'Generated reference for Batfish enums, constants, configuration types, page contracts, services, and CLI flags.'
  },
  {
    source: 'packages/types/README.md',
    target: 'packages/types.md',
    title: '@israyyo/batfish-types',
    description:
      'Shared TypeScript types, enums, constants, and event contracts for Batfish.'
  },
  {
    source: 'packages/webpack/README.md',
    target: 'packages/webpack.md',
    title: '@israyyo/batfish-webpack',
    description:
      'Rspack runtime entries, loaders, HTML rendering helpers, and public browser modules used by Batfish.'
  },
  {
    source: 'packages/core/README.md',
    target: 'packages/core.md',
    title: '@israyyo/batfish-core',
    description:
      'Core Node runtime for Batfish: configuration, Cordis services, Rspack config builders, dev server, and build pipeline.'
  },
  {
    source: 'packages/cli/README.md',
    target: 'packages/cli.md',
    title: '@israyyo/batfish-cli',
    description:
      'Command-line interface implementation for Batfish, including the CLI entry point and argument parser.'
  }
];

const zhPages: DocPageEntry[] = [
  {
    source: 'docs/zh/overview.md',
    target: 'zh/overview.md',
    title: '概览',
    description:
      '了解 Batfish 的功能、安装方式、页面与配置，以及这个静态站点生成器的工作方式。'
  },
  {
    source: 'docs/zh/configuration.md',
    target: 'zh/configuration.md',
    title: '配置',
    description:
      'Batfish 所有配置项参考，包括页面、样式表、Babel、Rspack 与插件。'
  },
  {
    source: 'docs/zh/cli.md',
    target: 'zh/cli.md',
    title: 'CLI 参考',
    description: 'Batfish 命令行接口的命令、参数与示例。'
  },
  {
    source: 'docs/zh/advanced-usage.md',
    target: 'zh/advanced-usage.md',
    title: '进阶用法',
    description:
      '在 Batfish 中使用 Markdown 包装组件、JSX 插值、数据注入、路由辅助与页面级样式。'
  },
  {
    source: 'docs/zh/batfish-modules.md',
    target: 'zh/batfish-modules.md',
    title: 'Batfish 模块',
    description:
      'Batfish 提供的浏览器模块：路由、URL 前缀、路由变化监听与 location 属性注入。'
  },
  {
    source: 'docs/zh/node-api.md',
    target: 'zh/node-api.md',
    title: 'Node API',
    description: '通过 Node.js 以编程方式启动、构建、托管和配置 Batfish 站点。'
  },
  {
    source: 'docs/zh/architecture.md',
    target: 'zh/architecture.md',
    title: '架构',
    description:
      'Batfish monorepo 的包依赖图、Cordis 插件运行时、构建管线与静态渲染架构。'
  },
  {
    source: 'docs/zh/q-and-a.md',
    target: 'zh/q-and-a.md',
    title: '常见问题',
    description: '关于 Batfish 页面、路由、数据注入与配置的常见问题解答。'
  },
  {
    source: 'docs/zh/api/types.md',
    target: 'zh/api/types.md',
    title: 'Batfish 类型 API',
    description:
      'Batfish 枚举、常量、配置类型、页面契约、服务与 CLI 参数的中文参考。'
  },
  {
    source: 'docs/zh/packages/types.md',
    target: 'zh/packages/types.md',
    title: '@israyyo/batfish-types',
    description: 'Batfish 共享的 TypeScript 类型、枚举、常量与事件契约。'
  },
  {
    source: 'docs/zh/packages/webpack.md',
    target: 'zh/packages/webpack.md',
    title: '@israyyo/batfish-webpack',
    description:
      'Batfish 使用的 Rspack 运行时入口、loader、HTML 渲染辅助与公共浏览器模块。'
  },
  {
    source: 'docs/zh/packages/core.md',
    target: 'zh/packages/core.md',
    title: '@israyyo/batfish-core',
    description:
      'Batfish 核心 Node 运行时：配置、Cordis 服务、Rspack 配置构建器、开发服务器与构建管线。'
  },
  {
    source: 'docs/zh/packages/cli.md',
    target: 'zh/packages/cli.md',
    title: '@israyyo/batfish-cli',
    description: 'Batfish 命令行接口实现，包括 CLI 入口与参数解析器。'
  }
];

function writeFileIfChanged(filePath: string, content: string | Buffer): void {
  const buffer = typeof content === 'string' ? Buffer.from(content) : content;
  try {
    if (fs.readFileSync(filePath).equals(buffer)) return;
  } catch {
    // Missing files are simply written below.
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, buffer);
}

function isGeneratedPageFile(name: string): boolean {
  return name.endsWith('.md') || /^batfish-.*\.png$/.test(name);
}

function removeStaleGeneratedPages(
  directory: string,
  desiredFiles: Set<string>
): void {
  if (!fs.existsSync(directory)) return;

  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      removeStaleGeneratedPages(entryPath, desiredFiles);
      if (fs.readdirSync(entryPath).length === 0) {
        fs.rmdirSync(entryPath);
      }
      continue;
    }
    if (isGeneratedPageFile(entry.name) && !desiredFiles.has(entryPath)) {
      fs.rmSync(entryPath);
    }
  }
}

function stripFrontMatter(content: string): string {
  return content.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
}

// jsxtreme-markdown treats {{ ... }} as an interpolation placeholder even
// inside fenced code blocks. Escape doubled braces inside fences so examples
// render literally on the docs site.
function escapeInterpolationInCodeFences(content: string): string {
  return content.replace(
    /(`{3,}|~{3,})[^\n]*\n[\s\S]*?\n\1[ \t]*(?:\n|$)/g,
    (block) => {
      const escaped = block.replace(/(?<!#)\{\{/g, '#{{');
      return escaped
        .split('\n')
        .map((line) =>
          /[{}]/.test(line) ? line.replace(/\b(href|src)=/g, '$1\u2060=') : line
        )
        .join('\n');
    }
  );
}

function writePage(
  entry: DocPageEntry,
  root: string,
  pagesDirectory: string
): void {
  const sourcePath = path.join(root, entry.source);
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Missing docs source: ${entry.source}`);
  }

  let content = fs
    .readFileSync(sourcePath, 'utf8')
    .replace(/\r\n/g, '\n')
    .trim();
  content = stripFrontMatter(content);
  if (entry.replaceHeading) {
    content = content.replace(entry.replaceHeading[0], entry.replaceHeading[1]);
  }
  content = escapeInterpolationInCodeFences(content);
  // Avoid jsxtreme-markdown's href/src attribute rewrite treating literal
  // code examples as live links. U+2060 is invisible and keeps samples readable.
  content = content.replace(/\b(href|src)=/g, '$1\u2060=');

  const frontMatter = [
    '---',
    `title: ${JSON.stringify(entry.title)}`,
    `description: ${JSON.stringify(entry.description)}`,
    '---',
    ''
  ].join('\n');

  const targetPath = path.join(pagesDirectory, entry.target);
  const relativeTarget = path.relative(pagesDirectory, targetPath);
  if (relativeTarget.startsWith('..') || path.isAbsolute(relativeTarget)) {
    throw new Error(`Invalid docs target: ${entry.target}`);
  }

  writeFileIfChanged(targetPath, `${frontMatter}\n${content}\n`);
}

function copyAssets(root: string, pagesDirectory: string): void {
  const assets: Array<[string, string]> = [
    ['batfish-dark.png', 'batfish-dark.png'],
    ['batfish-ultra.png', 'batfish-ultra.png'],
    ['docs-site/src/assets/batfish-logo.png', 'batfish-logo.png']
  ];
  for (const [source, target] of assets) {
    const sourcePath = path.join(root, source);
    if (!fs.existsSync(sourcePath)) {
      throw new Error(`Missing docs asset: ${source}`);
    }
    writeFileIfChanged(
      path.join(pagesDirectory, target),
      fs.readFileSync(sourcePath)
    );
  }
}

export interface PrepareDocsSiteOptions {
  /** Repository root containing docs and docs-site directories. */
  root?: string;
  /** Set to false to suppress the summary log line. */
  log?: boolean;
}

export interface PrepareDocsSiteResult {
  pagesDirectory: string;
  pageCount: number;
  zhPageCount: number;
}

/**
 * Copy repository Markdown docs and assets into docs-site pages and rebuild
 * the English and Chinese search indexes.
 */
export function prepareDocsSite(
  options: PrepareDocsSiteOptions = {}
): PrepareDocsSiteResult {
  const root = path.resolve(options.root || defaultRoot);
  const pagesDirectory = path.join(root, 'docs-site', 'src', 'pages');
  fs.mkdirSync(pagesDirectory, { recursive: true });
  const desiredPageFiles = new Set(
    [...pages, ...zhPages].map((entry) =>
      path.join(pagesDirectory, entry.target)
    )
  );
  for (const asset of [
    'batfish-dark.png',
    'batfish-ultra.png',
    'batfish-logo.png'
  ]) {
    desiredPageFiles.add(path.join(pagesDirectory, asset));
  }
  removeStaleGeneratedPages(pagesDirectory, desiredPageFiles);
  pages.forEach((entry) => writePage(entry, root, pagesDirectory));
  zhPages.forEach((entry) => writePage(entry, root, pagesDirectory));
  copyAssets(root, pagesDirectory);
  writeSearchIndex(pagesDirectory, pages);
  writeSearchIndex(pagesDirectory, zhPages, 'zh/search-index.json');

  if (options.log !== false) {
    console.log(
      `Prepared ${pages.length} English and ${zhPages.length} Chinese documentation pages plus search indexes in docs-site/src/pages`
    );
  }
  return {
    pagesDirectory,
    pageCount: pages.length,
    zhPageCount: zhPages.length
  };
}

const isMain =
  process.argv[1] !== undefined &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (isMain) {
  prepareDocsSite();
}
