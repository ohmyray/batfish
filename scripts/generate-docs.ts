import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';

interface CommentNode {
  type: string;
  value: string;
  start: number;
  end: number;
}

interface BaseNode {
  type: string;
  start: number;
  end: number;
}

interface IdentifierNode extends BaseNode {
  type: 'Identifier';
  name: string;
}

interface PropertyNode extends BaseNode {
  type: string;
  key?: BaseNode;
  optional?: boolean;
  typeAnnotation?: { typeAnnotation: BaseNode };
  params?: BaseNode[];
  returnType?: { typeAnnotation: BaseNode };
}

interface EnumMemberNode extends BaseNode {
  type: 'TSEnumMember';
  id: IdentifierNode;
  initializer?: BaseNode;
}

interface EnumDeclarationNode extends BaseNode {
  type: 'TSEnumDeclaration';
  id: IdentifierNode;
  members: EnumMemberNode[];
}

interface InterfaceDeclarationNode extends BaseNode {
  type: 'TSInterfaceDeclaration';
  id: IdentifierNode;
  extends?: Array<{ expression: BaseNode }>;
  body: BaseNode & { body: PropertyNode[] };
}

interface TypeAliasNode extends BaseNode {
  type: 'TSTypeAliasDeclaration';
  id: IdentifierNode;
}

interface VariableDeclarationNode extends BaseNode {
  type: 'VariableDeclaration';
  declarations: Array<
    BaseNode & {
      id: IdentifierNode;
      init?: BaseNode;
    }
  >;
}

type DeclarationNode =
  | EnumDeclarationNode
  | InterfaceDeclarationNode
  | TypeAliasNode
  | VariableDeclarationNode;

interface ExportNamedNode extends BaseNode {
  type: 'ExportNamedDeclaration';
  declaration?: DeclarationNode;
}

interface ProgramNode {
  body: Array<BaseNode>;
}

interface ParsedFile {
  program: ProgramNode;
  comments?: CommentNode[];
}

interface SourceFile {
  filename: string;
  source: string;
  ast: ParsedFile;
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const typesSourceDirectory = path.join(root, 'packages/types/src');

const sections: Array<{ title: string; description: string; files: string[] }> =
  [
    {
      title: 'Enumerations',
      description:
        'Runtime enums shared by the CLI, Node API, Cordis runtime, and type package.',
      files: ['enums.ts']
    },
    {
      title: 'Constants',
      description:
        'Runtime constants and legacy constant names exported by Batfish.',
      files: ['constants.ts']
    },
    {
      title: 'Events and Progress',
      description: 'Event payload maps, handlers, and progress snapshots.',
      files: ['events.ts']
    },
    {
      title: 'Configuration',
      description:
        'Input and resolved configuration shapes, plugin hooks, and app options.',
      files: ['config.ts']
    },
    {
      title: 'Pages and Rendering',
      description:
        'Page metadata, routes, context data, and HTML rendering options.',
      files: ['pages.ts']
    },
    {
      title: 'Compiler and Assets',
      description: 'Rspack compiler statistics and asset manifest shapes.',
      files: ['compiler.ts']
    },
    {
      title: 'Cordis Services and App',
      description:
        'Service contracts exposed on the Cordis context and the application handle.',
      files: ['services.ts']
    },
    {
      title: 'CLI',
      description: 'Parsed CLI argument and flag types.',
      files: ['cli.ts']
    }
  ];

function loadSource(filename: string): SourceFile {
  const filePath = path.join(typesSourceDirectory, filename);
  const source = fs.readFileSync(filePath, 'utf8');
  const ast = parse(source, {
    sourceType: 'module',
    plugins: ['typescript'],
    attachComment: true
  }) as unknown as ParsedFile;
  return { filename, source, ast };
}

function findJSDoc(
  comments: CommentNode[] | undefined,
  nodeStart: number,
  previousEnd: number
): string {
  if (!comments) return '';
  const candidates = comments.filter(
    (comment) =>
      comment.type === 'CommentBlock' &&
      comment.value.startsWith('*') &&
      comment.end <= nodeStart &&
      comment.start >= previousEnd
  );
  const comment = candidates[candidates.length - 1];
  if (!comment) return '';
  const lines = comment.value
    .slice(1, -1)
    .split('\n')
    .map((line) => line.replace(/^\s*\*\s?/, '').trimEnd());
  while (lines.length > 0 && lines[0].trim() === '') lines.shift();
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
  return lines
    .join('\n')
    .replace(/\{@link\s+([^}]+)\}/g, '`$1`')
    .trim();
}

function inlineCode(text: string): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return '';
  const fence = normalized.includes('`') ? '``' : '`';
  return `${fence}${normalized}${fence}`;
}

function tableCell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

function descriptionMarkdown(description: string): string {
  if (!description) return '';
  return description
    .split(/\n\n+/)
    .map((paragraph) => paragraph.replace(/\n/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n');
}

function memberType(source: string, node: PropertyNode): string {
  if (node.type === 'TSPropertySignature' && node.typeAnnotation) {
    return source
      .slice(
        node.typeAnnotation.typeAnnotation.start,
        node.typeAnnotation.typeAnnotation.end
      )
      .trim();
  }
  const text = source.slice(node.start, node.end).replace(/;$/, '').trim();
  return text.replace(/\s+/g, ' ');
}

function memberName(source: string, node: PropertyNode): string {
  if (node.key) {
    const key = source.slice(node.key.start, node.key.end).trim();
    return node.optional ? `${key}?` : key;
  }
  if (node.type === 'TSIndexSignature') {
    return source.slice(node.start, node.end).replace(/;$/, '').trim();
  }
  return '';
}

function renderEnum(
  source: string,
  comments: CommentNode[] | undefined,
  node: EnumDeclarationNode,
  previousEnd: number
): string {
  const name = node.id.name;
  const description = findJSDoc(comments, node.start, previousEnd);
  const lines: string[] = [`### ${inlineCode(name)}`, ''];
  if (description) {
    lines.push(descriptionMarkdown(description), '');
  }
  lines.push('| Member | Value | Description |', '| --- | --- | --- |');
  let memberPreviousEnd = node.start;
  for (const member of node.members) {
    const memberDescription = findJSDoc(
      comments,
      member.start,
      memberPreviousEnd
    );
    const value = member.initializer
      ? source.slice(member.initializer.start, member.initializer.end).trim()
      : String(node.members.indexOf(member));
    lines.push(
      `| ${inlineCode(member.id.name)} | ${tableCell(
        inlineCode(value)
      )} | ${tableCell(memberDescription.replace(/\n+/g, ' '))} |`
    );
    memberPreviousEnd = member.end;
  }
  lines.push('');
  return lines.join('\n');
}

function renderInterface(
  source: string,
  comments: CommentNode[] | undefined,
  node: InterfaceDeclarationNode,
  previousEnd: number
): string {
  const name = node.id.name;
  const description = findJSDoc(comments, node.start, previousEnd);
  const lines: string[] = [`### ${inlineCode(name)}`, ''];
  if (description) {
    lines.push(descriptionMarkdown(description), '');
  }
  if (node.extends && node.extends.length > 0) {
    const parents = node.extends
      .map((item) =>
        source.slice(item.expression.start, item.expression.end).trim()
      )
      .join(', ');
    lines.push(`Extends ${inlineCode(parents)}.`, '');
  }
  const members = node.body.body;
  if (members.length === 0) {
    lines.push('_No members documented._', '');
    return lines.join('\n');
  }
  lines.push(
    '| Member | Type / Signature | Description |',
    '| --- | --- | --- |'
  );
  let memberPreviousEnd = node.body.start;
  for (const member of members) {
    const memberDescription = findJSDoc(
      comments,
      member.start,
      memberPreviousEnd
    );
    const memberTypeText =
      member.type === 'TSMethodSignature' ||
      member.type === 'TSCallSignatureDeclaration'
        ? source.slice(member.start, member.end).replace(/;$/, '').trim()
        : memberType(source, member);
    lines.push(
      `| ${inlineCode(memberName(source, member))} | ${tableCell(
        inlineCode(memberTypeText)
      )} | ${tableCell(memberDescription.replace(/\n+/g, ' '))} |`
    );
    memberPreviousEnd = member.end;
  }
  lines.push('');
  return lines.join('\n');
}

function renderTypeAlias(
  source: string,
  comments: CommentNode[] | undefined,
  node: TypeAliasNode,
  previousEnd: number
): string {
  const name = node.id.name;
  const description = findJSDoc(comments, node.start, previousEnd);
  const declaration = source.slice(node.start, node.end).trim();
  const lines: string[] = [`### ${inlineCode(name)}`, ''];
  if (description) {
    lines.push(descriptionMarkdown(description), '');
  }
  lines.push('```ts', declaration, '```', '');
  return lines.join('\n');
}

function renderVariable(
  source: string,
  comments: CommentNode[] | undefined,
  node: VariableDeclarationNode,
  previousEnd: number
): string {
  const lines: string[] = [];
  let previous = previousEnd;
  for (const declarator of node.declarations) {
    const name = declarator.id.name;
    const description = findJSDoc(comments, declarator.start, previous);
    const initializer = declarator.init
      ? source.slice(declarator.init.start, declarator.init.end).trim()
      : '';
    lines.push(`### ${inlineCode(name)}`, '');
    if (description) {
      lines.push(descriptionMarkdown(description), '');
    }
    if (initializer.length > 90 || initializer.includes('\n')) {
      lines.push('```ts', `${name} = ${initializer}`, '```', '');
    } else {
      lines.push(`Value: ${inlineCode(initializer)}`, '');
    }
    previous = declarator.end;
  }
  return lines.join('\n');
}

function renderFile(file: SourceFile): string {
  const lines: string[] = [];
  const comments = file.ast.comments;
  let previousEnd = 0;
  for (const statement of file.ast.program.body) {
    if (statement.type !== 'ExportNamedDeclaration') {
      previousEnd = statement.end;
      continue;
    }
    const declaration = (statement as ExportNamedNode).declaration;
    if (!declaration) {
      previousEnd = statement.end;
      continue;
    }
    let rendered = '';
    if (declaration.type === 'TSEnumDeclaration') {
      rendered = renderEnum(
        file.source,
        comments,
        declaration as EnumDeclarationNode,
        previousEnd
      );
    } else if (declaration.type === 'TSInterfaceDeclaration') {
      rendered = renderInterface(
        file.source,
        comments,
        declaration as InterfaceDeclarationNode,
        previousEnd
      );
    } else if (declaration.type === 'TSTypeAliasDeclaration') {
      rendered = renderTypeAlias(
        file.source,
        comments,
        declaration as TypeAliasNode,
        previousEnd
      );
    } else if (declaration.type === 'VariableDeclaration') {
      rendered = renderVariable(
        file.source,
        comments,
        declaration as VariableDeclarationNode,
        previousEnd
      );
    }
    if (rendered) {
      lines.push(rendered);
    }
    previousEnd = statement.end;
  }
  return lines.join('\n').trimEnd();
}

function generate(): string {
  const lines: string[] = [
    '# Batfish Types API',
    '',
    'This reference is generated from `packages/types/src` by `npm run build-docs`.',
    'Do not edit this file by hand; update the TypeScript source and regenerate it.',
    '',
    'The default export of `@israyyo/batfish-types` is the frozen `constants` object.',
    'All enums and constants are available from the package root, and every interface or',
    'type alias is exported as a type-only export.',
    ''
  ];

  for (const section of sections) {
    lines.push(`## ${section.title}`, '', section.description, '');
    for (const filename of section.files) {
      const file = loadSource(filename);
      const rendered = renderFile(file);
      if (rendered) {
        lines.push(rendered, '');
      }
    }
  }

  return `${lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd()}\n`;
}

const outputPath = path.join(root, 'docs/api/types.md');
const content = generate();

if (process.argv.includes('--check')) {
  const existing = fs.existsSync(outputPath)
    ? fs.readFileSync(outputPath, 'utf8')
    : '';
  if (existing !== content) {
    console.error(
      'docs/api/types.md is out of date. Run `npm run build-docs` and commit the result.'
    );
    process.exit(1);
  }
} else {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, content);
  console.log(
    `Generated docs/api/types.md (${content.split('\n').length} lines)`
  );
}

export { generate };
