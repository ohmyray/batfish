import type { JsDocParam, ParsedJsDoc } from './model.ts';

interface RawTag {
  name: string;
  lines: string[];
}

function cleanCommentLines(raw: string): string[] {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  const cleaned = lines.map((line, index) => {
    let value = line;
    if (index === 0) {
      value = value.replace(/^\*+/, '');
    } else {
      value = value.replace(/^\s*\*(?:[ \t]?)/, '');
    }
    return value.replace(/[ \t]+$/g, '');
  });
  while (cleaned.length > 0 && cleaned[0].trim() === '') cleaned.shift();
  while (cleaned.length > 0 && cleaned[cleaned.length - 1].trim() === '') {
    cleaned.pop();
  }
  return cleaned;
}

function splitTagLine(line: string): { name: string; rest: string } | null {
  const trimmed = line.trimStart();
  if (!trimmed.startsWith('@')) return null;
  const match = /^@([A-Za-z][\w-]*)(?:[ \t]+([\s\S]*))?$/.exec(trimmed);
  if (!match) return null;
  return { name: match[1].toLowerCase(), rest: match[2] || '' };
}

function parseBracedType(value: string): { type?: string; rest: string } {
  const trimmed = value.trimStart();
  if (!trimmed.startsWith('{')) return { rest: trimmed };
  let depth = 0;
  let end = -1;
  for (let index = 0; index < trimmed.length; index += 1) {
    const character = trimmed[index];
    if (character === '{') depth += 1;
    else if (character === '}') {
      depth -= 1;
      if (depth === 0) {
        end = index;
        break;
      }
    }
  }
  if (end === -1) return { rest: trimmed };
  const type = trimmed.slice(1, end).trim();
  const rest = trimmed.slice(end + 1).trimStart();
  return { type: type || undefined, rest };
}

function parseParamTag(content: string): JsDocParam | null {
  const { type, rest } = parseBracedType(content);
  const match = /^(\[[^\]]+\]|[^\s]+)(?:[ \t]+([\s\S]*))?$/.exec(rest.trim());
  if (!match) return null;
  let rawName = match[1].trim();
  const optional = rawName.startsWith('[') && rawName.endsWith(']');
  if (optional) {
    rawName = rawName.slice(1, -1);
    const equalsIndex = rawName.indexOf('=');
    if (equalsIndex !== -1) rawName = rawName.slice(0, equalsIndex);
  }
  const description = (match[2] || '').replace(/^[-—:]\s*/, '').trim();
  return {
    name: rawName,
    type,
    description,
    optional: Boolean(optional || /^[A-Za-z0-9_$.[\]]+\?/.test(rawName))
  };
}

function replaceInlineLinks(text: string): string {
  return text.replace(
    /\{@link\s+([^\s}]+)(?:\s+([^}]+))?\}/g,
    (_match, target: string, label?: string) => {
      const display = label ? label.trim() : target;
      return `\`${display}\``;
    }
  );
}

function joinTagLines(lines: string[]): string {
  return lines.join('\n').replace(/^\n+|\n+$/g, '');
}

export function parseJsDoc(raw: string | undefined): ParsedJsDoc {
  const result: ParsedJsDoc = {
    description: '',
    params: [],
    throws: [],
    examples: [],
    see: [],
    internal: false
  };
  if (!raw) return result;

  const lines = cleanCommentLines(raw);
  const descriptionLines: string[] = [];
  const tags: RawTag[] = [];
  let currentTag: RawTag | null = null;
  let fenceMarker: string | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    const fenceMatch = /^(`{3,}|~{3,})/.exec(trimmed);
    if (fenceMatch) {
      if (!fenceMarker) {
        fenceMarker = fenceMatch[1][0];
      } else if (fenceMatch[1][0] === fenceMarker) {
        fenceMarker = null;
      }
    }
    const tag = fenceMarker ? null : splitTagLine(line);
    if (tag) {
      currentTag = { name: tag.name, lines: tag.rest ? [tag.rest] : [] };
      tags.push(currentTag);
    } else if (currentTag) {
      currentTag.lines.push(line);
    } else {
      descriptionLines.push(line);
    }
  }

  result.description = replaceInlineLinks(
    joinTagLines(descriptionLines).trim()
  );

  for (const tag of tags) {
    const content = joinTagLines(tag.lines).trim();
    switch (tag.name) {
      case 'param':
      case 'arg':
      case 'argument': {
        const param = parseParamTag(joinTagLines(tag.lines));
        if (param) result.params.push(param);
        break;
      }
      case 'returns':
      case 'return': {
        const { type, rest } = parseBracedType(joinTagLines(tag.lines));
        if (!result.returns) {
          result.returns = {
            type,
            description: replaceInlineLinks(rest.trim())
          };
        }
        break;
      }
      case 'throws':
      case 'exception': {
        if (content) {
          const { type, rest } = parseBracedType(content);
          const description = replaceInlineLinks((rest || type || '').trim());
          result.throws.push(
            type && rest ? `\`${type}\` — ${description}` : description
          );
        }
        break;
      }
      case 'example': {
        if (content) result.examples.push(content);
        break;
      }
      case 'deprecated': {
        result.deprecated = replaceInlineLinks(content);
        break;
      }
      case 'since': {
        result.since = content;
        break;
      }
      case 'see':
      case 'seealso': {
        if (content) result.see.push(replaceInlineLinks(content));
        break;
      }
      case 'remarks':
      case 'remark': {
        if (content) {
          result.description = result.description
            ? `${result.description}\n\n${replaceInlineLinks(content)}`
            : replaceInlineLinks(content);
        }
        break;
      }
      case 'name':
      case 'alias': {
        if (content) result.name = content.split(/\s+/)[0];
        break;
      }
      case 'internal':
      case 'private': {
        result.internal = true;
        break;
      }
      default:
        break;
    }
  }

  return result;
}

/**
 * Normalize JSDoc prose into Markdown while keeping lists, tables, quotes,
 * and fenced code blocks intact. Plain wrapped lines become paragraph text.
 */
export function formatMarkdownText(text: string | undefined): string {
  if (!text) return '';
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const output: string[] = [];
  let paragraph: string[] = [];
  let fence: { character: string; length: number } | null = null;

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    output.push(paragraph.join(' '));
    paragraph = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.replace(/\t/g, '  ').replace(/[ \t]+$/g, '');
    const trimmed = line.trim();

    if (fence) {
      output.push(line);
      const closing = /^\s*(`{3,}|~{3,})\s*$/.exec(line);
      if (
        closing &&
        closing[1][0] === fence.character &&
        closing[1].length >= fence.length
      ) {
        fence = null;
      }
      continue;
    }

    const openingFence = /^\s*(`{3,}|~{3,})/.exec(line);
    if (openingFence) {
      flushParagraph();
      output.push(line);
      fence = {
        character: openingFence[1][0],
        length: openingFence[1].length
      };
      continue;
    }

    if (!trimmed) {
      flushParagraph();
      if (output.length > 0 && output[output.length - 1] !== '') {
        output.push('');
      }
      continue;
    }

    const isStructural =
      /^\s*([-*+]\s+|\d+\.\s+|>\s?|#{1,6}\s|\|)/.test(line) ||
      /^\s{2,}\S/.test(line);
    if (isStructural) {
      flushParagraph();
      output.push(line);
      continue;
    }

    paragraph.push(trimmed);
  }
  flushParagraph();

  return output
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
