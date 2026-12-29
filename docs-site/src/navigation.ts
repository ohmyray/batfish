import {
  getLocaleFromPath,
  localizePath,
  stripLocalePrefix,
  type Locale
} from './i18n';

export interface NavItem {
  title: string;
  href: string;
  shortTitle?: string;
  sourcePath: string;
  groupTitle?: string;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export interface LocalizedText {
  en: string;
  zh: string;
}

interface NavItemDefinition {
  title: LocalizedText;
  href: string;
  shortTitle?: LocalizedText;
  sourcePath: LocalizedText;
}

interface NavGroupDefinition {
  title: LocalizedText;
  items: NavItemDefinition[];
}

export const navigationDefinitions: NavGroupDefinition[] = [
  {
    title: { en: 'Getting started', zh: '快速开始' },
    items: [
      {
        title: { en: 'Overview', zh: '概览' },
        href: '/overview/',
        sourcePath: { en: 'README.md', zh: 'docs/zh/overview.md' }
      },
      {
        title: { en: 'Configuration', zh: '配置' },
        href: '/configuration/',
        sourcePath: {
          en: 'docs/configuration.md',
          zh: 'docs/zh/configuration.md'
        }
      },
      {
        title: { en: 'CLI reference', zh: 'CLI 参考' },
        href: '/cli/',
        sourcePath: { en: 'docs/cli.md', zh: 'docs/zh/cli.md' }
      }
    ]
  },
  {
    title: { en: 'Guides', zh: '指南' },
    items: [
      {
        title: { en: 'Advanced usage', zh: '进阶用法' },
        href: '/advanced-usage/',
        sourcePath: {
          en: 'docs/advanced-usage.md',
          zh: 'docs/zh/advanced-usage.md'
        }
      },
      {
        title: { en: 'Batfish modules', zh: 'Batfish 模块' },
        href: '/batfish-modules/',
        sourcePath: {
          en: 'docs/batfish-modules.md',
          zh: 'docs/zh/batfish-modules.md'
        }
      },
      {
        title: { en: 'Node API', zh: 'Node API' },
        href: '/node-api/',
        sourcePath: { en: 'docs/node-api.md', zh: 'docs/zh/node-api.md' }
      },
      {
        title: { en: 'Architecture', zh: '架构' },
        href: '/architecture/',
        sourcePath: {
          en: 'docs/architecture.md',
          zh: 'docs/zh/architecture.md'
        }
      },
      {
        title: { en: 'Q & A', zh: '常见问题' },
        href: '/q-and-a/',
        sourcePath: { en: 'docs/q-and-a.md', zh: 'docs/zh/q-and-a.md' }
      }
    ]
  },
  {
    title: { en: 'Reference', zh: '参考' },
    items: [
      {
        title: { en: 'TypeScript API', zh: 'TypeScript API' },
        href: '/api/types/',
        sourcePath: { en: 'docs/api/types.md', zh: 'docs/zh/api/types.md' }
      }
    ]
  },
  {
    title: { en: 'Workspace packages', zh: '工作区包' },
    items: [
      {
        title: { en: '@israyyo/batfish-types', zh: '@israyyo/batfish-types' },
        href: '/packages/types/',
        shortTitle: { en: 'types', zh: 'types' },
        sourcePath: {
          en: 'packages/types/README.md',
          zh: 'docs/zh/packages/types.md'
        }
      },
      {
        title: {
          en: '@israyyo/batfish-webpack',
          zh: '@israyyo/batfish-webpack'
        },
        href: '/packages/webpack/',
        shortTitle: { en: 'webpack', zh: 'webpack' },
        sourcePath: {
          en: 'packages/webpack/README.md',
          zh: 'docs/zh/packages/webpack.md'
        }
      },
      {
        title: { en: '@israyyo/batfish-core', zh: '@israyyo/batfish-core' },
        href: '/packages/core/',
        shortTitle: { en: 'core', zh: 'core' },
        sourcePath: {
          en: 'packages/core/README.md',
          zh: 'docs/zh/packages/core.md'
        }
      },
      {
        title: { en: '@israyyo/batfish-cli', zh: '@israyyo/batfish-cli' },
        href: '/packages/cli/',
        shortTitle: { en: 'cli', zh: 'cli' },
        sourcePath: {
          en: 'packages/cli/README.md',
          zh: 'docs/zh/packages/cli.md'
        }
      }
    ]
  }
];

function pick(text: LocalizedText, locale: Locale): string {
  return locale === 'zh' ? text.zh : text.en;
}

export function getNavigation(locale: Locale = 'en'): NavGroup[] {
  return navigationDefinitions.map((group) => ({
    title: pick(group.title, locale),
    items: group.items.map((item) => ({
      title: pick(item.title, locale),
      href: localizePath(item.href, locale),
      shortTitle: item.shortTitle ? pick(item.shortTitle, locale) : undefined,
      sourcePath: pick(item.sourcePath, locale),
      groupTitle: pick(group.title, locale)
    }))
  }));
}

export const navigation: NavGroup[] = getNavigation('en');

export function normalizePath(pathname?: string): string {
  if (!pathname || pathname === '/') return '/';
  const withoutTrailingSlash = pathname.replace(/\/+$/, '');
  return `${withoutTrailingSlash}/`;
}

export interface FlatNavItem extends NavItem {
  groupTitle: string;
}

export function flattenNavigation(locale: Locale = 'en'): FlatNavItem[] {
  return getNavigation(locale).flatMap((group) =>
    group.items.map((item) => ({ ...item, groupTitle: group.title }))
  );
}

function canonicalPath(pathname?: string): string {
  return normalizePath(stripLocalePrefix(pathname));
}

export function getCurrentNavItem(pathname?: string): FlatNavItem | undefined {
  const locale = getLocaleFromPath(pathname);
  const currentPath = canonicalPath(pathname);
  return flattenNavigation(locale).find(
    (item) => canonicalPath(item.href) === currentPath
  );
}

export function getAdjacentNavItems(pathname?: string): {
  previous?: FlatNavItem;
  next?: FlatNavItem;
} {
  const locale = getLocaleFromPath(pathname);
  const items = flattenNavigation(locale);
  const currentPath = canonicalPath(pathname);
  const index = items.findIndex(
    (item) => canonicalPath(item.href) === currentPath
  );
  if (index === -1) return {};
  return {
    previous: index > 0 ? items[index - 1] : undefined,
    next: index < items.length - 1 ? items[index + 1] : undefined
  };
}
