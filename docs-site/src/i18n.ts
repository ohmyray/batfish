import { SITE_BASE_PATH } from './site-meta.ts';

export type Locale = 'en' | 'zh';

export interface LocaleMeta {
  code: Locale;
  label: string;
  shortLabel: string;
  htmlLang: string;
  ogLocale: string;
}

export const DEFAULT_LOCALE: Locale = 'en';

export const LOCALES: Record<Locale, LocaleMeta> = {
  en: {
    code: 'en',
    label: 'English',
    shortLabel: 'EN',
    htmlLang: 'en',
    ogLocale: 'en_US'
  },
  zh: {
    code: 'zh',
    label: '中文',
    shortLabel: '中文',
    htmlLang: 'zh-CN',
    ogLocale: 'zh_CN'
  }
};

export function getAlternateLocale(locale: Locale): Locale {
  return locale === 'zh' ? 'en' : 'zh';
}

export function isLocale(value: string | null | undefined): value is Locale {
  return value === 'en' || value === 'zh';
}

function ensureLeadingSlash(pathname: string): string {
  if (!pathname) return '/';
  return pathname.startsWith('/') ? pathname : `/${pathname}`;
}

const NORMALIZED_SITE_BASE_PATH = SITE_BASE_PATH.replace(/^\/+|\/+$/g, '');

function stripSiteBasePath(pathname: string): string {
  const path = ensureLeadingSlash(pathname);
  if (!NORMALIZED_SITE_BASE_PATH) return path;
  const base = `/${NORMALIZED_SITE_BASE_PATH}`;
  const pathOnly = path.split(/[?#]/)[0];
  if (pathOnly === base) return '/';
  if (pathOnly.startsWith(`${base}/`)) {
    return path.slice(base.length) || '/';
  }
  return path;
}

export function prependSiteBasePath(pathname: string): string {
  if (!NORMALIZED_SITE_BASE_PATH) return pathname;
  const base = `/${NORMALIZED_SITE_BASE_PATH}`;
  if (pathname === base || pathname.startsWith(`${base}/`)) return pathname;
  return `${base}${pathname.startsWith('/') ? pathname : `/${pathname}`}`;
}

export function getLocaleFromPath(pathname?: string): Locale {
  const path = stripSiteBasePath(pathname || '/').split(/[?#]/)[0];
  return path === '/zh' || path.startsWith('/zh/') ? 'zh' : 'en';
}

/** Strip base and `/zh` locale prefixes, returning the site-neutral path. */
export function stripLocalePrefix(pathname?: string): string {
  const path = stripSiteBasePath(pathname || '/');
  const pathOnly = path.split(/[?#]/)[0];
  if (pathOnly === '/zh') return '/';
  if (pathOnly.startsWith('/zh/')) return pathOnly.slice(3) || '/';
  return pathOnly;
}

export function localizePath(pathname: string, locale: Locale): string {
  const path = stripSiteBasePath(pathname);
  let localized: string;
  if (locale === 'zh') {
    if (path === '/zh') localized = '/zh/';
    else if (path.startsWith('/zh/')) localized = path;
    else if (path === '/') localized = '/zh/';
    else localized = `/zh${path}`;
  } else if (path === '/zh') {
    localized = '/';
  } else if (path.startsWith('/zh/')) {
    localized = path.slice(3) || '/';
  } else {
    localized = path;
  }
  return prependSiteBasePath(localized);
}

export function localizeLocationPath(
  location: { pathname?: string; search?: string; hash?: string } | undefined,
  locale: Locale
): string {
  const base = stripLocalePrefix(location && location.pathname);
  return `${localizePath(base, locale)}${(location && location.search) || ''}${
    (location && location.hash) || ''
  }`;
}

export function languageSwitchHref(
  location: { pathname?: string; search?: string; hash?: string } | undefined,
  targetLocale: Locale
): string {
  const pathname = stripLocalePrefix(location && location.pathname);
  if (pathname === '/404/' || pathname === '/404') {
    return localizePath('/', targetLocale);
  }
  return localizeLocationPath(location, targetLocale);
}

/** Build the absolute, path-only URL for a localized page. */
export function absoluteLocalizedUrl(
  origin: string,
  pathname: string | undefined,
  locale: Locale
): string {
  const normalizedOrigin = origin.replace(/\/+$/, '');
  const localizedPath = localizePath(stripLocalePrefix(pathname), locale);
  return `${normalizedOrigin}${localizedPath}`;
}

export type FeatureIconName =
  | 'code'
  | 'react'
  | 'markdown'
  | 'route'
  | 'plugin'
  | 'check';

export interface HomeFeatureCopy {
  icon: FeatureIconName;
  title: string;
  description: string;
}

export interface HomeDocCardCopy {
  eyebrow: string;
  title: string;
  description: string;
  href: string;
}

export interface SiteStrings {
  skipToContent: string;
  brandHomeAria: string;
  primaryNavAria: string;
  nav: {
    docs: string;
    api: string;
    packages: string;
    github: string;
  };
  language: {
    switchLabel: string;
    switchAria: string;
  };
  theme: {
    light: string;
    dark: string;
    theme: string;
    switchToLight: string;
    switchToDark: string;
    switchToTheme: string;
  };
  search: {
    trigger: string;
    openAria: string;
    dialogAria: string;
    placeholder: string;
    inputAria: string;
    clearAria: string;
    closeAria: string;
    loading: string;
    errorTitle: string;
    errorBody: string;
    retry: string;
    emptyTitle: string;
    hint: string;
    noResultsTitle: (query: string) => string;
    noResultsBody: string;
    resultsCount: (count: number) => string;
    resultsAria: string;
    footerNavigate: string;
    footerOpen: string;
    footerClose: string;
    quickSearches: string[];
  };
  footer: {
    description: string;
    docs: string;
    reference: string;
    community: string;
    overview: string;
    configuration: string;
    advancedUsage: string;
    cli: string;
    typesApi: string;
    modules: string;
    nodeApi: string;
    architecture: string;
    githubRepo: string;
    npmPackage: string;
    qa: string;
    builtWith: string;
    license: string;
  };
  docs: {
    copy: string;
    copied: string;
    copyAria: string;
    closeNavigation: string;
    documentation: string;
    mobileMenu: string;
    breadcrumbAria: string;
    breadcrumbHome: string;
    breadcrumbDocs: string;
    onThisPage: string;
    editPrompt: string;
    editLink: string;
    previous: string;
    next: string;
    pageNavigationAria: string;
    sidebarAria: string;
  };
  notFound: {
    title: string;
    description: string;
    heading: string;
    body: string;
    browseDocs: string;
    backHome: string;
  };
  home: {
    documentTitle: string;
    metaDescription: string;
    ogDescription: string;
    eyebrow: string;
    heroTitleLead: string;
    heroTitleHighlight: string;
    heroLead: string;
    getStarted: string;
    exploreApi: string;
    searchPlaceholder: string;
    installAria: string;
    featuresEyebrow: string;
    featuresTitle: string;
    featuresLead: string;
    features: HomeFeatureCopy[];
    docsEyebrow: string;
    docsTitle: string;
    docsLead: string;
    docCards: HomeDocCardCopy[];
    readMore: string;
    ctaEyebrow: string;
    ctaTitle: string;
    ctaLead: string;
    readGuide: string;
    viewOnGithub: string;
    npmPackage: string;
  };
  siteDescription: string;
}

const en: SiteStrings = {
  skipToContent: 'Skip to content',
  brandHomeAria: 'Batfish home',
  primaryNavAria: 'Primary navigation',
  nav: {
    docs: 'Docs',
    api: 'API',
    packages: 'Packages',
    github: 'GitHub'
  },
  language: {
    switchLabel: '中文',
    switchAria: 'Switch to Chinese'
  },
  theme: {
    light: 'Light theme',
    dark: 'Dark theme',
    theme: 'Theme',
    switchToLight: 'Switch to light theme',
    switchToDark: 'Switch to dark theme',
    switchToTheme: 'Switch theme'
  },
  search: {
    trigger: 'Search',
    openAria: 'Search documentation',
    dialogAria: 'Search documentation',
    placeholder: 'Search documentation…',
    inputAria: 'Search documentation',
    clearAria: 'Clear search',
    closeAria: 'Close search',
    loading: 'Loading search index…',
    errorTitle: 'Search is unavailable right now.',
    errorBody:
      'The search index could not be loaded. Check your connection and try again.',
    retry: 'Try again',
    emptyTitle: 'Search across every guide, option, and API type.',
    hint: 'Try searching for',
    noResultsTitle: (query) => `No results for “${query}”`,
    noResultsBody:
      'Try a shorter keyword, a configuration option name, or a guide topic.',
    resultsCount: (count) => `${count} ${count === 1 ? 'result' : 'results'}`,
    resultsAria: 'Search results',
    footerNavigate: 'to navigate',
    footerOpen: 'to open',
    footerClose: 'to close',
    quickSearches: [
      'router.prefetch',
      'Markdown',
      'routing',
      'plugins',
      'sitemap'
    ]
  },
  footer: {
    description:
      'A focused React and Rspack static-site generator. Typed end to end, extensible through Cordis, and built with Batfish.',
    docs: 'Docs',
    reference: 'Reference',
    community: 'Community',
    overview: 'Overview',
    configuration: 'Configuration',
    advancedUsage: 'Advanced usage',
    cli: 'CLI reference',
    typesApi: 'TypeScript API',
    modules: 'Batfish modules',
    nodeApi: 'Node API',
    architecture: 'Architecture',
    githubRepo: 'GitHub repository',
    npmPackage: 'npm package',
    qa: 'Q & A',
    builtWith:
      'Built with Batfish, rendered as static HTML, hydrated with React.',
    license: 'ISC licensed.'
  },
  docs: {
    copy: 'Copy',
    copied: 'Copied',
    copyAria: 'Copy code block',
    closeNavigation: 'Close navigation',
    documentation: 'Documentation',
    mobileMenu: 'Menu',
    breadcrumbAria: 'Breadcrumb',
    breadcrumbHome: 'Home',
    breadcrumbDocs: 'Docs',
    onThisPage: 'On this page',
    editPrompt: 'Spotted a typo or outdated detail?',
    editLink: 'Edit this page on GitHub',
    previous: 'Previous',
    next: 'Next',
    pageNavigationAria: 'Page navigation',
    sidebarAria: 'Documentation navigation'
  },
  notFound: {
    title: 'Page not found | Batfish',
    description: 'The page you were looking for could not be found.',
    heading: 'This page swam away.',
    body: 'We could not find that page. Try the documentation index or head back to the home page.',
    browseDocs: 'Browse the docs',
    backHome: 'Back to home'
  },
  home: {
    documentTitle: 'Batfish — The React-powered static-site generator',
    metaDescription:
      'Batfish is a React and Rspack static-site generator with TypeScript APIs, Markdown pages, and a Cordis plugin runtime.',
    ogDescription:
      'A focused static-site generator powered by React, Rspack, and TypeScript.',
    eyebrow: 'React + Rspack · TypeScript 7 workspace',
    heroTitleLead: 'Static sites that move at',
    heroTitleHighlight: 'batfish speed.',
    heroLead:
      'Batfish turns React components and Markdown into fast static HTML, then hydrates them with a tiny client router. Configure pages in TypeScript and extend the build through Cordis.',
    getStarted: 'Get started',
    exploreApi: 'Explore the TypeScript API',
    searchPlaceholder: 'Search docs — options, APIs, guides…',
    installAria: 'Install command',
    featuresEyebrow: 'Why Batfish',
    featuresTitle: 'Everything a focused static site needs.',
    featuresLead:
      'No sprawling plugin ecosystem — just typed packages, a fast compiler, and the hooks you need to make each page your own.',
    features: [
      {
        icon: 'code',
        title: 'TypeScript-first workspace',
        description:
          'Types, enums, runtime packages, and the CLI live in focused workspace packages with generated declarations and API docs.'
      },
      {
        icon: 'react',
        title: 'React + Rspack',
        description:
          'Compose pages as React components, bundle with Rspack, and hydrate only the route that the visitor requested.'
      },
      {
        icon: 'markdown',
        title: 'Markdown that speaks JSX',
        description:
          'Interpolate JSX and JavaScript into Markdown, wrap pages per route, and extract heading metadata for tables of contents.'
      },
      {
        icon: 'route',
        title: 'Client-side routing',
        description:
          'Link hijacking, intent-based chunk prefetching, a route progress indicator, scroll restoration, page-level code splitting, and URL prefixing work out of the box.'
      },
      {
        icon: 'plugin',
        title: 'Cordis plugin runtime',
        description:
          'Services, lifecycle events, and command plugins are wired through a typed Cordis application context.'
      },
      {
        icon: 'check',
        title: 'Static HTML, production ready',
        description:
          'Pre-render every route to static HTML with hashed assets, inlined critical CSS, and optional sitemap output.'
      }
    ],
    docsEyebrow: 'Documentation',
    docsTitle: 'Read the docs. Built by Batfish.',
    docsLead:
      'This site is compiled by the same Batfish workspace you see here: TypeScript pages, Markdown docs, and a custom docs layout.',
    docCards: [
      {
        eyebrow: 'START HERE',
        title: 'Overview',
        description:
          'See what Batfish includes, install the packages, and create your first static page in a few minutes.',
        href: '/overview/'
      },
      {
        eyebrow: 'CONFIGURE',
        title: 'Configuration',
        description:
          'Browse every option, default value, and hook for pages, styles, Babel, Rspack, and Cordis plugins.',
        href: '/configuration/'
      },
      {
        eyebrow: 'REFERENCE',
        title: 'TypeScript API',
        description:
          'Generated from packages/types: enums, constants, configuration shapes, page contracts, services, and CLI flags.',
        href: '/api/types/'
      },
      {
        eyebrow: 'INTERNALS',
        title: 'Architecture',
        description:
          'Understand the package graph, the Cordis runtime, the static build pipeline, and how the dev server is wired.',
        href: '/architecture/'
      }
    ],
    readMore: 'Read more',
    ctaEyebrow: 'Open source',
    ctaTitle: 'Start building with Batfish today.',
    ctaLead:
      'Install the package from npm, or dive into the source and the workspace packages on GitHub.',
    readGuide: 'Read the guide',
    viewOnGithub: 'View on GitHub',
    npmPackage: '@israyyo/batfish on npm'
  },
  siteDescription:
    'Batfish is a React and Rspack static-site generator with TypeScript APIs, Markdown pages, and a Cordis plugin runtime.'
};

const zh: SiteStrings = {
  skipToContent: '跳转到正文',
  brandHomeAria: 'Batfish 首页',
  primaryNavAria: '主导航',
  nav: {
    docs: '文档',
    api: 'API',
    packages: '包',
    github: 'GitHub'
  },
  language: {
    switchLabel: 'EN',
    switchAria: 'Switch to English'
  },
  theme: {
    light: '浅色主题',
    dark: '深色主题',
    theme: '主题',
    switchToLight: '切换到浅色主题',
    switchToDark: '切换到深色主题',
    switchToTheme: '切换主题'
  },
  search: {
    trigger: '搜索',
    openAria: '搜索文档',
    dialogAria: '搜索文档',
    placeholder: '搜索文档…',
    inputAria: '搜索文档',
    clearAria: '清空搜索',
    closeAria: '关闭搜索',
    loading: '正在加载搜索索引…',
    errorTitle: '搜索暂不可用。',
    errorBody: '无法加载搜索索引，请检查网络连接后重试。',
    retry: '重试',
    emptyTitle: '搜索所有指南、配置项与 API 类型。',
    hint: '试试搜索',
    noResultsTitle: (query) => `没有找到“${query}”的结果`,
    noResultsBody: '试试更短的关键词、配置项名称或指南主题。',
    resultsCount: (count) => `${count} 条结果`,
    resultsAria: '搜索结果',
    footerNavigate: '导航',
    footerOpen: '打开',
    footerClose: '关闭',
    quickSearches: ['router.prefetch', 'Markdown', '路由', '插件', 'sitemap']
  },
  footer: {
    description:
      '专注的 React 与 Rspack 静态站点生成器。端到端类型安全，通过 Cordis 扩展，并用 Batfish 自身构建。',
    docs: '文档',
    reference: '参考',
    community: '社区',
    overview: '概览',
    configuration: '配置',
    advancedUsage: '进阶用法',
    cli: 'CLI 参考',
    typesApi: 'TypeScript API',
    modules: 'Batfish 模块',
    nodeApi: 'Node API',
    architecture: '架构',
    githubRepo: 'GitHub 仓库',
    npmPackage: 'npm 包',
    qa: '常见问题',
    builtWith: '使用 Batfish 构建，输出为静态 HTML，由 React 完成水合。',
    license: 'ISC 许可证。'
  },
  docs: {
    copy: '复制',
    copied: '已复制',
    copyAria: '复制代码块',
    closeNavigation: '关闭导航',
    documentation: '文档',
    mobileMenu: '菜单',
    breadcrumbAria: '面包屑导航',
    breadcrumbHome: '首页',
    breadcrumbDocs: '文档',
    onThisPage: '本页目录',
    editPrompt: '发现错别字或过时内容？',
    editLink: '在 GitHub 上编辑此页',
    previous: '上一篇',
    next: '下一篇',
    pageNavigationAria: '页面导航',
    sidebarAria: '文档导航'
  },
  notFound: {
    title: '页面未找到 | Batfish',
    description: '你访问的页面不存在。',
    heading: '这个页面游走了。',
    body: '我们找不到这个页面。可以试试文档索引，或返回首页。',
    browseDocs: '浏览文档',
    backHome: '返回首页'
  },
  home: {
    documentTitle: 'Batfish — 由 React 驱动的静态站点生成器',
    metaDescription:
      'Batfish 是一个基于 React 与 Rspack 的静态站点生成器，提供 TypeScript API、Markdown 页面与 Cordis 插件运行时。',
    ogDescription:
      '由 React、Rspack 与 TypeScript 驱动的专注型静态站点生成器。',
    eyebrow: 'React + Rspack · TypeScript 7 工作区',
    heroTitleLead: '静态站点，也能有',
    heroTitleHighlight: 'batfish 般的速度。',
    heroLead:
      'Batfish 将 React 组件与 Markdown 转换为快速的静态 HTML，再用轻量客户端路由完成水合。用 TypeScript 配置页面，通过 Cordis 扩展构建流程。',
    getStarted: '开始使用',
    exploreApi: '探索 TypeScript API',
    searchPlaceholder: '搜索文档 — 配置项、API、指南…',
    installAria: '安装命令',
    featuresEyebrow: '为什么选择 Batfish',
    featuresTitle: '专注型静态站点所需的一切。',
    featuresLead:
      '没有庞杂的插件生态——只有带类型的包、快速的编译器，以及让每个页面独具特色的钩子。',
    features: [
      {
        icon: 'code',
        title: 'TypeScript 优先的工作区',
        description:
          '类型、枚举、运行时包与 CLI 分布在职责清晰的 workspace 包中，并自动生成类型声明与 API 文档。'
      },
      {
        icon: 'react',
        title: 'React + Rspack',
        description:
          '用 React 组件编写页面，由 Rspack 打包，并只为访问者当前请求的路由注入水合脚本。'
      },
      {
        icon: 'markdown',
        title: 'Markdown 也能写 JSX',
        description:
          '在 Markdown 中插值 JSX 与 JavaScript 表达式，按路由包装页面，并提取标题元数据生成目录。'
      },
      {
        icon: 'route',
        title: '客户端路由',
        description:
          '开箱即用的链接劫持、基于意图的代码块预取、路由进度条、滚动位置恢复、页面级代码分割与 URL 前缀处理。'
      },
      {
        icon: 'plugin',
        title: 'Cordis 插件运行时',
        description:
          '服务、生命周期事件与命令插件通过带类型约束的 Cordis 应用上下文连接。'
      },
      {
        icon: 'check',
        title: '静态 HTML，面向生产',
        description:
          '将每个路由预渲染为静态 HTML，配合带哈希的资源文件名、内联关键 CSS 和可选的 sitemap 输出。'
      }
    ],
    docsEyebrow: '文档',
    docsTitle: '阅读文档。由 Batfish 构建。',
    docsLead:
      '这个站点就是由你所看到的同一个 Batfish 工作区编译而成：TypeScript 页面、Markdown 文档与自定义文档布局。',
    docCards: [
      {
        eyebrow: '从这里开始',
        title: '概览',
        description:
          '了解 Batfish 包含哪些能力、安装这些包，并在几分钟内创建你的第一个静态页面。',
        href: '/overview/'
      },
      {
        eyebrow: '配置',
        title: '配置',
        description:
          '浏览页面、样式表、Babel、Rspack 与 Cordis 插件的所有选项、默认值和钩子。',
        href: '/configuration/'
      },
      {
        eyebrow: '参考',
        title: 'TypeScript API',
        description:
          '由 packages/types 生成：枚举、常量、配置结构、页面契约、服务与 CLI 参数。',
        href: '/api/types/'
      },
      {
        eyebrow: '内部原理',
        title: '架构',
        description:
          '理解包依赖图、Cordis 运行时、静态构建管线以及开发服务器的装配方式。',
        href: '/architecture/'
      }
    ],
    readMore: '了解更多',
    ctaEyebrow: '开源',
    ctaTitle: '今天就开始用 Batfish 构建。',
    ctaLead: '从 npm 安装这个包，或在 GitHub 上深入源码与工作区包。',
    readGuide: '阅读指南',
    viewOnGithub: '在 GitHub 查看',
    npmPackage: '@israyyo/batfish（npm）'
  },
  siteDescription:
    'Batfish 是一个基于 React 与 Rspack 的静态站点生成器，提供 TypeScript API、Markdown 页面与 Cordis 插件运行时。'
};

export const SITE_STRINGS: Record<Locale, SiteStrings> = { en, zh };

export function getSiteStrings(locale: Locale): SiteStrings {
  return SITE_STRINGS[locale];
}

export function getLocaleMeta(locale: Locale): LocaleMeta {
  return LOCALES[locale];
}
