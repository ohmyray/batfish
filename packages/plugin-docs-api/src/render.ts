import { formatMarkdownText } from './jsdoc.ts';
import type {
  ApiEntry,
  ClassMemberDoc,
  DocPageDefinition,
  DocSectionDefinition,
  JsDocParam,
  JsDocReturn,
  ObjectPropertyDoc
} from './model.ts';

function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function inlineCode(text: string): string {
  const normalized = collapseWhitespace(text);
  if (!normalized) return '';
  const fence = normalized.includes('`') ? '``' : '`';
  return `${fence}${normalized}${fence}`;
}

function tableCell(text: string): string {
  return collapseWhitespace(text).replace(/\|/g, '\\|');
}

function codeFence(language: string, content: string): string {
  const longest = Math.max(
    0,
    ...Array.from(content.matchAll(/`+/g), (match) => match[0].length)
  );
  const fence = '`'.repeat(Math.max(3, longest + 1));
  return `${fence}${language}\n${content.trimEnd()}\n${fence}`;
}

function renderExample(example: string): string {
  const trimmed = example.trim();
  if (/^(`{3,}|~{3,})/.test(trimmed)) return trimmed;
  return codeFence('ts', trimmed);
}

function renderMetadata(
  entry: Pick<
    ApiEntry,
    | 'params'
    | 'returns'
    | 'throws'
    | 'examples'
    | 'see'
    | 'deprecated'
    | 'since'
  >
): string[] {
  const lines: string[] = [];

  if (entry.deprecated) {
    const text = collapseWhitespace(entry.deprecated);
    lines.push(`> **Deprecated:** ${text}`, '');
  }

  if (entry.params.length > 0) {
    lines.push('**Parameters**', '');
    for (const param of entry.params) {
      lines.push(renderParam(param));
    }
    lines.push('');
  }

  if (entry.returns) {
    lines.push(renderReturn(entry.returns), '');
  }

  if (entry.throws.length > 0) {
    lines.push('**Throws**', '');
    for (const item of entry.throws) {
      lines.push(`- ${collapseWhitespace(item)}`);
    }
    lines.push('');
  }

  if (entry.examples.length > 0) {
    lines.push(entry.examples.length > 1 ? '**Examples**' : '**Example**', '');
    entry.examples.forEach((example, index) => {
      if (index > 0) lines.push('');
      lines.push(renderExample(example));
    });
    lines.push('');
  }

  if (entry.see.length > 0) {
    lines.push('**See also**', '');
    for (const item of entry.see) {
      lines.push(`- ${collapseWhitespace(item)}`);
    }
    lines.push('');
  }

  if (entry.since) {
    lines.push(`**Since** ${inlineCode(entry.since)}`, '');
  }

  return lines;
}

function renderParam(param: JsDocParam): string {
  const type = param.type ? ` (${inlineCode(param.type)})` : '';
  const optional = param.optional ? ' *optional*' : '';
  const description = param.description
    ? ` — ${collapseWhitespace(param.description)}`
    : '';
  return `- ${inlineCode(param.name)}${type}${optional}${description}`;
}

function renderReturn(returns: JsDocReturn): string {
  const type = returns.type ? inlineCode(returns.type) : '';
  const description = collapseWhitespace(returns.description);
  if (type && description) return `**Returns** ${type} — ${description}`;
  if (type) return `**Returns** ${type}`;
  return `**Returns** ${description}`;
}

function renderFunction(
  entry: Extract<ApiEntry, { kind: 'function' }>
): string[] {
  const lines: string[] = [];
  if (entry.signatures.length > 0) {
    const signatures =
      entry.signatures.length > 1
        ? entry.signatures.join(';\n')
        : entry.signatures[0];
    lines.push(codeFence('ts', signatures), '');
  }
  lines.push(...renderMetadata(entry));
  return lines;
}

function renderEnum(entry: Extract<ApiEntry, { kind: 'enum' }>): string[] {
  const lines: string[] = [];
  if (entry.members.length === 0) {
    lines.push('*No members documented.*', '');
    return lines;
  }
  lines.push('| Member | Value | Description |', '| --- | --- | --- |');
  for (const member of entry.members) {
    lines.push(
      `| ${inlineCode(member.name)} | ${tableCell(
        inlineCode(member.value)
      )} | ${tableCell(formatMarkdownText(member.description))} |`
    );
  }
  lines.push('');
  return lines;
}

function renderInterface(
  entry: Extract<ApiEntry, { kind: 'interface' }>
): string[] {
  const lines: string[] = [];
  if (entry.extends.length > 0) {
    lines.push(
      `Extends ${entry.extends
        .map((parent) => inlineCode(parent))
        .join(', ')}.`,
      ''
    );
  }
  if (entry.members.length === 0) {
    lines.push('*No members documented.*', '');
    return lines;
  }
  lines.push(
    '| Member | Type / Signature | Description |',
    '| --- | --- | --- |'
  );
  for (const member of entry.members) {
    lines.push(
      `| ${inlineCode(member.name)} | ${tableCell(
        inlineCode(member.type)
      )} | ${tableCell(formatMarkdownText(member.description))} |`
    );
  }
  lines.push('');
  return lines;
}

function renderTypeAlias(
  entry: Extract<ApiEntry, { kind: 'type-alias' }>
): string[] {
  const lines: string[] = [];
  if (entry.declaration) {
    lines.push(codeFence('ts', entry.declaration), '');
  }
  return lines;
}

function renderVariable(
  entry: Extract<ApiEntry, { kind: 'variable' }>
): string[] {
  const lines: string[] = [];
  if (entry.properties.length > 0) {
    lines.push(
      '**Properties**',
      '',
      '| Property | Value | Description |',
      '| --- | --- | --- |'
    );
    for (const property of entry.properties) {
      lines.push(renderObjectProperty(property));
    }
    lines.push('');
  } else if (entry.initializer) {
    if (entry.initializer.length > 90 || entry.initializer.includes('\n')) {
      lines.push(codeFence('ts', `${entry.name} = ${entry.initializer}`), '');
    } else {
      lines.push(`Value: ${inlineCode(entry.initializer)}`, '');
    }
  }
  return lines;
}

function renderObjectProperty(property: ObjectPropertyDoc): string {
  return `| ${inlineCode(property.name)} | ${tableCell(
    inlineCode(property.value)
  )} | ${tableCell(formatMarkdownText(property.description))} |`;
}

function renderClassMemberTable(
  title: string,
  members: ClassMemberDoc[]
): string[] {
  if (members.length === 0) return [];
  const lines = [
    `**${title}**`,
    '',
    '| Member | Signature | Description |',
    '| --- | --- | --- |'
  ];
  for (const member of members) {
    lines.push(
      `| ${inlineCode(member.name)} | ${tableCell(
        inlineCode(member.signature)
      )} | ${tableCell(formatMarkdownText(member.description))} |`
    );
  }
  lines.push('');
  return lines;
}

function renderClass(entry: Extract<ApiEntry, { kind: 'class' }>): string[] {
  const lines: string[] = [];
  if (entry.signature) {
    lines.push(codeFence('ts', entry.signature), '');
  }
  lines.push(...renderClassMemberTable('Methods', entry.methods));
  lines.push(...renderClassMemberTable('Properties', entry.properties));
  return lines;
}

export function renderEntry(entry: ApiEntry): string {
  const lines: string[] = [`### ${inlineCode(entry.name)}`, ''];

  if (entry.deprecated) {
    lines.push(`> **Deprecated:** ${collapseWhitespace(entry.deprecated)}`, '');
  }

  const description = formatMarkdownText(entry.description);
  if (description) {
    lines.push(description, '');
  }

  if (entry.kind === 'enum') {
    lines.push(...renderEnum(entry));
  } else if (entry.kind === 'interface') {
    lines.push(...renderInterface(entry));
  } else if (entry.kind === 'type-alias') {
    lines.push(...renderTypeAlias(entry));
  } else if (entry.kind === 'variable') {
    lines.push(...renderVariable(entry));
  } else if (entry.kind === 'function') {
    // Deprecated was already rendered above; metadata skips it below.
    lines.push(
      ...renderFunction({
        ...entry,
        deprecated: undefined
      })
    );
  } else if (entry.kind === 'class') {
    lines.push(...renderClass(entry));
  }

  return lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd();
}

interface RenderedSection {
  definition: DocSectionDefinition;
  entries: ApiEntry[];
}

export function renderPage(
  page: DocPageDefinition,
  sections: RenderedSection[]
): string {
  const lines: string[] = [`# ${page.name}`, ''];

  const description = formatMarkdownText(page.description);
  if (description) {
    lines.push(description, '');
  }

  lines.push(
    '*This page is generated from TypeScript source JSDoc comments by `npm run build-docs`. Do not edit it by hand; update the source comments and regenerate it.*',
    ''
  );

  for (const section of sections) {
    lines.push(`## ${section.definition.title}`, '');
    const sectionDescription = formatMarkdownText(
      section.definition.description
    );
    if (sectionDescription) {
      lines.push(sectionDescription, '');
    }
    for (const entry of section.entries) {
      lines.push(renderEntry(entry), '');
    }
  }

  return `${lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd()}\n`;
}
