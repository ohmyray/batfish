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
  version: number;
  documents: SearchDocument[];
}

export interface SearchResult {
  document: SearchDocument;
  section: SearchSection;
  score: number;
  snippet: string;
  url: string;
}

export interface HighlightPart {
  text: string;
  match: boolean;
}

export function tokenizeSearchQuery(query: string): string[] {
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const raw of query.toLowerCase().split(/\s+/)) {
    const token = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    if (!token || seen.has(token)) continue;
    seen.add(token);
    tokens.push(token);
  }
  return tokens;
}

function countOccurrences(
  haystack: string,
  needle: string,
  max: number
): number {
  if (!needle) return 0;
  let count = 0;
  let index = 0;
  while (count < max) {
    const found = haystack.indexOf(needle, index);
    if (found === -1) break;
    count += 1;
    index = found + needle.length;
  }
  return count;
}

export function createSearchSnippet(
  content: string,
  tokens: string[],
  maxLength = 150
): string {
  const text = content.replace(/\s+/g, ' ').trim();
  if (!text) return '';
  if (text.length <= maxLength) return text;

  const lower = text.toLowerCase();
  let matchIndex = -1;
  for (const token of tokens) {
    const index = lower.indexOf(token);
    if (index !== -1 && (matchIndex === -1 || index < matchIndex)) {
      matchIndex = index;
    }
  }

  if (matchIndex === -1) {
    return `${text.slice(0, maxLength).trimEnd()}…`;
  }

  let start = Math.max(0, matchIndex - Math.floor(maxLength / 3));
  let end = Math.min(text.length, start + maxLength);
  if (end === text.length) {
    start = Math.max(0, end - maxLength);
  }
  if (start > 0) {
    const nextSpace = text.indexOf(' ', start);
    if (nextSpace !== -1 && nextSpace < matchIndex) start = nextSpace + 1;
  }
  if (end < text.length) {
    const previousSpace = text.lastIndexOf(' ', end);
    if (previousSpace > matchIndex) end = previousSpace;
  }

  return `${start > 0 ? '…' : ''}${text.slice(start, end).trim()}${
    end < text.length ? '…' : ''
  }`;
}

export function searchDocuments(
  documents: SearchDocument[],
  rawQuery: string,
  limit = 10
): SearchResult[] {
  const tokens = tokenizeSearchQuery(rawQuery);
  if (tokens.length === 0) return [];
  const phrase = rawQuery.trim().toLowerCase().replace(/\s+/g, ' ');
  const results: SearchResult[] = [];

  for (const document of documents) {
    const title = document.title.toLowerCase();
    const description = document.description.toLowerCase();
    let best: SearchResult | null = null;

    for (const section of document.sections) {
      const heading = section.heading.toLowerCase();
      const content = section.content.toLowerCase();
      const combined = `${title} ${heading} ${content} ${description}`;
      if (!tokens.every((token) => combined.includes(token))) continue;

      let score = 0;
      if (heading && heading === phrase) score += 180;
      else if (heading && heading.startsWith(phrase)) score += 110;
      else if (heading && heading.includes(phrase)) score += 80;

      if (title === phrase) score += 150;
      else if (title.includes(phrase)) score += 65;

      if (description.includes(phrase)) score += 20;

      for (const token of tokens) {
        if (heading === token) score += 55;
        else if (heading.startsWith(token)) score += 34;
        else if (heading.includes(token)) score += 22;

        if (title.includes(token)) score += 14;
        if (description.includes(token)) score += 5;
        score += countOccurrences(content, token, 6) * 7;
      }

      if (phrase.includes(' ') && content.includes(phrase)) score += 25;

      const snippet = createSearchSnippet(
        section.content || document.description,
        tokens
      );
      const candidate: SearchResult = {
        document,
        section,
        score,
        snippet,
        url: `${document.url}${section.anchor ? `#${section.anchor}` : ''}`
      };
      if (!best || candidate.score > best.score) best = candidate;
    }

    if (best) results.push(best);
  }

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, limit);
}

export function highlightText(text: string, tokens: string[]): HighlightPart[] {
  if (!text) return [];
  const uniqueTokens = [...new Set(tokens)]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (uniqueTokens.length === 0) return [{ text, match: false }];

  const pattern = new RegExp(
    `(${uniqueTokens
      .map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|')})`,
    'gi'
  );
  const parts: HighlightPart[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      parts.push({ text: text.slice(lastIndex, index), match: false });
    }
    parts.push({ text: match[0], match: true });
    lastIndex = index + match[0].length;
  }
  if (lastIndex < text.length) {
    parts.push({ text: text.slice(lastIndex), match: false });
  }
  return parts;
}
