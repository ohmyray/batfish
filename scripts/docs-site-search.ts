import fs from 'node:fs';
import path from 'node:path';

export interface SearchSection {
  heading: string;
  anchor: string;
  content: string;
}

export interface SearchDocument {
  title: string;
  description: string;
  url: string;
  sections: SearchSection[];
}

export interface SearchIndex {
  version: 1;
  documents: SearchDocument[];
}

export interface SearchIndexPageEntry {
  source: string;
  target: string;
  title: string;
  description: string;
}

interface RawSection extends SearchSection {
  parts: string[];
}

function createSlugger(): (text: string) => string {
  const used = new Set<string>();
  return (text: string) => {
    const base = text
      .trim()
      .toLowerCase()
      .replace(/<[^>]+>/g, '')
      .replace(/`/g, '')
      .replace(/[^\p{L}\p{N}_\s-]/gu, '')
      .replace(/\s/g, '-');
    let slug = base;
    let suffix = 0;
    while (used.has(slug)) {
      suffix += 1;
      slug = `${base}-${suffix}`;
    }
    used.add(slug);
    return slug;
  };
}

export function urlForDocsTarget(target: string): string {
  const withoutExtension = target.replace(/\.md$/i, '');
  const normalized = withoutExtension
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .replace(/(^|\/)index$/i, '$1')
    .replace(/^\/+|\/+$/g, '');
  return normalized ? `/${normalized}/` : '/';
}

function inlineText(input: string): string {
  return input
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1')
    .replace(/\[([^\]]+)\]/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/[*_~]{1,3}([^*_~]+)[*_~]{1,3}/g, '$1')
    .replace(/\\([\\`*_{}[\]()#+\-.!])/g, '$1')
    .replace(/\{\{([\s\S]*?)\}\}/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripFrontMatter(markdown: string): string {
  return markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
}

function markdownToSections(markdown: string): SearchSection[] {
  const slug = createSlugger();
  const body = stripFrontMatter(markdown).replace(/\r\n?/g, '\n');
  const lines = body.split('\n');
  const sections: RawSection[] = [];
  let current: RawSection = {
    heading: '',
    anchor: '',
    content: '',
    parts: []
  };
  let inCodeFence = false;
  let fenceMarker = '';
  let inTableOfContents = false;

  const flush = () => {
    const content = current.parts.join(' ').replace(/\s+/g, ' ').trim();
    if (current.heading || content) {
      current.content = content;
      sections.push(current);
    }
  };

  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!inCodeFence) {
        inCodeFence = true;
        fenceMarker = marker;
      } else if (marker === fenceMarker) {
        inCodeFence = false;
        fenceMarker = '';
      }
      continue;
    }

    if (inCodeFence) {
      if (!inTableOfContents) {
        const codeText = line.replace(/\s+/g, ' ').trim();
        if (codeText) current.parts.push(codeText);
      }
      continue;
    }

    const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = inlineText(headingMatch[2]);
      const anchor = slug(text);
      if (text.toLowerCase() === 'table of contents' || text === '目录') {
        inTableOfContents = true;
        continue;
      }
      if (inTableOfContents && level <= 2) {
        inTableOfContents = false;
      }
      if (inTableOfContents) continue;
      if (level >= 2 && level <= 4) {
        flush();
        current = { heading: text, anchor, content: '', parts: [] };
      } else if (level >= 5) {
        current.parts.push(text);
      }
      continue;
    }

    if (inTableOfContents) continue;
    if (!line.trim()) continue;
    if (/^\s*<!--/.test(line)) continue;
    if (/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line)) {
      continue;
    }
    if (/^\s*\[[^\]]+\]:\s+\S+/.test(line)) continue;

    const text = inlineText(
      line
        .replace(/^\s{0,3}>\s?/, '')
        .replace(/^\s{0,3}(?:[-*+]|\d+\.)\s+/, '')
        .replace(/^\s*\|/, '')
        .replace(/\|\s*$/g, '')
        .replace(/\s*\|\s*/g, ' · ')
    );
    if (text) current.parts.push(text);
  }

  flush();

  // Every document needs an entry point even when its body is empty.
  if (sections.length === 0) {
    sections.push({ heading: '', anchor: '', content: '', parts: [] });
  }
  return sections.map(({ heading, anchor, content }) => ({
    heading,
    anchor,
    content
  }));
}

export function buildSearchIndex(
  pagesDirectory: string,
  entries: SearchIndexPageEntry[]
): SearchIndex {
  const documents = entries.map((entry) => {
    const pagePath = path.join(pagesDirectory, entry.target);
    const markdown = fs.readFileSync(pagePath, 'utf8');
    return {
      title: entry.title,
      description: entry.description,
      url: urlForDocsTarget(entry.target),
      sections: markdownToSections(markdown)
    };
  });
  return { version: 1, documents };
}

export function writeSearchIndex(
  pagesDirectory: string,
  entries: SearchIndexPageEntry[],
  outputRelativePath = 'search-index.json'
): string {
  const index = buildSearchIndex(pagesDirectory, entries);
  const outputPath = path.join(pagesDirectory, outputRelativePath);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const content = `${JSON.stringify(index)}\n`;
  try {
    if (fs.readFileSync(outputPath, 'utf8') === content) return outputPath;
  } catch {
    // Missing output files are written below.
  }
  fs.writeFileSync(outputPath, content);
  return outputPath;
}
