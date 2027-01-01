import { parse } from '@babel/parser';
import type {
  ApiEntry,
  ClassMemberDoc,
  EnumMemberDoc,
  InterfaceMemberDoc,
  ObjectPropertyDoc,
  ParsedJsDoc
} from './model.ts';
import { parseJsDoc } from './jsdoc.ts';

interface CommentNode {
  type: string;
  value: string;
  start: number;
  end: number;
}

interface AnyNode {
  type: string;
  start: number;
  end: number;
  [key: string]: any;
}

interface LocalSymbol {
  name: string;
  kind:
    | 'function'
    | 'class'
    | 'interface'
    | 'type-alias'
    | 'enum'
    | 'variable'
    | 'unknown';
  nodes: AnyNode[];
  declaration?: AnyNode;
  rawDoc: string;
  order: number;
}

interface ExportRecord {
  exportName: string;
  localName: string;
}

interface ExportSpecifierNode extends AnyNode {
  type: 'ExportSpecifier';
  local: { name: string };
  exported: { name?: string; value?: string };
}

function findBlockComment(
  comments: CommentNode[] | undefined,
  start: number,
  end: number
): string {
  if (!comments) return '';
  let found = '';
  for (const comment of comments) {
    if (
      comment.type === 'CommentBlock' &&
      comment.value.startsWith('*') &&
      comment.start >= start &&
      comment.end <= end
    ) {
      found = comment.value;
    }
  }
  return found;
}

function stripExportPrefix(text: string): string {
  return text
    .replace(/^(?:export\s+)?(?:default\s+)?(?:declare\s+)?/, '')
    .trim();
}

function stripStatementSemicolon(text: string): string {
  return text.replace(/;\s*$/, '').trim();
}

function functionSignature(source: string, node: AnyNode): string {
  const end = node.body ? node.body.start : node.end;
  let text = source.slice(node.start, end).trim();
  text = text.replace(
    /^(?:export\s+)?(?:default\s+)?(?:declare\s+)?(?:async\s+)?function\s+/,
    ''
  );
  text = stripStatementSemicolon(text);
  return text
    .split('\n')
    .map((line) => line.replace(/\s+$/g, ''))
    .join('\n')
    .trim();
}

function getPropertyName(source: string, node: AnyNode): string {
  const key = node.key;
  if (!key) return '';
  if (key.type === 'Identifier') return key.name;
  return source.slice(key.start, key.end).trim();
}

function memberTypeText(source: string, node: AnyNode): string {
  if (
    node.type === 'TSPropertySignature' &&
    node.typeAnnotation?.typeAnnotation
  ) {
    return source
      .slice(
        node.typeAnnotation.typeAnnotation.start,
        node.typeAnnotation.typeAnnotation.end
      )
      .trim();
  }
  if (node.type === 'TSIndexSignature') {
    return stripStatementSemicolon(source.slice(node.start, node.end).trim());
  }
  return stripStatementSemicolon(
    source.slice(node.start, node.end).trim()
  ).replace(/\s+/g, ' ');
}

function interfaceMemberName(source: string, node: AnyNode): string {
  if (node.type === 'TSIndexSignature') {
    return stripStatementSemicolon(source.slice(node.start, node.end).trim());
  }
  const name = getPropertyName(source, node);
  return node.optional ? `${name}?` : name;
}

function extractEnumMembers(
  source: string,
  node: AnyNode,
  comments: CommentNode[] | undefined
): EnumMemberDoc[] {
  const members: EnumMemberDoc[] = [];
  let previousEnd = node.start;
  for (const member of node.members ?? []) {
    const rawDoc = findBlockComment(comments, previousEnd, member.start);
    const doc = parseJsDoc(rawDoc || undefined);
    const value = member.initializer
      ? source.slice(member.initializer.start, member.initializer.end).trim()
      : String(members.length);
    members.push({
      name: member.id?.name ?? getPropertyName(source, member),
      value,
      description: doc.description
    });
    previousEnd = member.end;
  }
  return members;
}

function extractInterfaceMembers(
  source: string,
  node: AnyNode,
  comments: CommentNode[] | undefined
): InterfaceMemberDoc[] {
  const members: InterfaceMemberDoc[] = [];
  const body = node.body;
  let previousEnd = body.start;
  for (const member of body.body ?? []) {
    const rawDoc = findBlockComment(comments, previousEnd, member.start);
    const doc = parseJsDoc(rawDoc || undefined);
    const memberType =
      member.type === 'TSMethodSignature' ||
      member.type === 'TSCallSignatureDeclaration'
        ? stripStatementSemicolon(source.slice(member.start, member.end).trim())
        : memberTypeText(source, member);
    members.push({
      name: interfaceMemberName(source, member),
      type: memberType,
      description: doc.description
    });
    previousEnd = member.end;
  }
  return members;
}

function unwrapObjectExpression(node: AnyNode | undefined): AnyNode | null {
  if (!node) return null;
  if (node.type === 'ObjectExpression') return node;
  if (
    node.type === 'CallExpression' &&
    node.callee?.type === 'MemberExpression' &&
    node.callee.object?.type === 'Identifier' &&
    node.callee.object.name === 'Object' &&
    node.callee.property?.name === 'freeze' &&
    node.arguments?.length > 0
  ) {
    return unwrapObjectExpression(node.arguments[0]);
  }
  return null;
}

function extractObjectProperties(
  source: string,
  objectNode: AnyNode,
  comments: CommentNode[] | undefined
): ObjectPropertyDoc[] {
  const properties: ObjectPropertyDoc[] = [];
  let previousEnd = objectNode.start;
  let hasDocumentedProperty = false;
  for (const property of objectNode.properties ?? []) {
    if (property.type !== 'ObjectProperty') continue;
    const rawDoc = findBlockComment(comments, previousEnd, property.start);
    if (rawDoc) hasDocumentedProperty = true;
    const doc = parseJsDoc(rawDoc || undefined);
    properties.push({
      name: getPropertyName(source, property),
      value: source.slice(property.value.start, property.value.end).trim(),
      description: doc.description
    });
    previousEnd = property.end;
  }
  return hasDocumentedProperty ? properties : [];
}

function classMembers(
  source: string,
  node: AnyNode,
  comments: CommentNode[] | undefined
): { methods: ClassMemberDoc[]; properties: ClassMemberDoc[] } {
  const methods: ClassMemberDoc[] = [];
  const properties: ClassMemberDoc[] = [];
  let previousEnd = node.body?.start ?? node.start;
  for (const member of node.body?.body ?? []) {
    const rawDoc = findBlockComment(comments, previousEnd, member.start);
    const doc = parseJsDoc(rawDoc || undefined);
    if (member.type === 'ClassMethod' || member.type === 'ClassPrivateMethod') {
      const end = member.body ? member.body.start : member.end;
      let signature = source.slice(member.start, end).trim();
      signature = signature.replace(
        /^(?:(?:public|private|protected|static|async|override|abstract)\s+)*/,
        ''
      );
      methods.push({
        name: getPropertyName(source, member),
        signature: stripStatementSemicolon(signature),
        description: doc.description
      });
    } else if (
      member.type === 'ClassProperty' ||
      member.type === 'ClassPrivateProperty'
    ) {
      const end = member.end;
      properties.push({
        name: getPropertyName(source, member),
        signature: stripStatementSemicolon(
          source.slice(member.start, end).trim()
        ),
        description: doc.description
      });
    }
    previousEnd = member.end;
  }
  return { methods, properties };
}

function entryBase(
  exportName: string,
  rawDoc: string
): { name: string; exportName: string; doc: ParsedJsDoc } {
  const doc = parseJsDoc(rawDoc || undefined);
  return { name: doc.name || exportName, exportName, doc };
}

function buildEntry(
  source: string,
  comments: CommentNode[] | undefined,
  exportName: string,
  symbol: LocalSymbol
): ApiEntry {
  const { name, doc } = entryBase(exportName, symbol.rawDoc);
  const base = {
    name,
    exportName,
    description: doc.description,
    params: doc.params,
    returns: doc.returns,
    throws: doc.throws,
    examples: doc.examples,
    see: doc.see,
    deprecated: doc.deprecated,
    since: doc.since,
    internal: doc.internal
  };

  if (symbol.kind === 'enum') {
    return {
      ...base,
      kind: 'enum',
      members: extractEnumMembers(
        source,
        symbol.nodes[symbol.nodes.length - 1],
        comments
      )
    };
  }

  if (symbol.kind === 'interface') {
    const node = symbol.nodes[symbol.nodes.length - 1];
    const parentNames: string[] = (node.extends ?? []).map((item: AnyNode) =>
      source.slice(item.expression.start, item.expression.end).trim()
    );
    return {
      ...base,
      kind: 'interface',
      extends: parentNames,
      members: extractInterfaceMembers(source, node, comments)
    };
  }

  if (symbol.kind === 'type-alias') {
    const node = symbol.nodes[symbol.nodes.length - 1];
    return {
      ...base,
      kind: 'type-alias',
      declaration: stripExportPrefix(source.slice(node.start, node.end).trim())
    };
  }

  if (symbol.kind === 'function') {
    const signatureNodes = symbol.nodes.filter((node) => !node.body);
    const nodes = signatureNodes.length > 0 ? signatureNodes : symbol.nodes;
    return {
      ...base,
      kind: 'function',
      signatures: nodes.map((node) => functionSignature(source, node))
    };
  }

  if (symbol.kind === 'class') {
    const node = symbol.nodes[symbol.nodes.length - 1];
    let signature = source.slice(node.start, node.body.start).trim();
    signature = stripExportPrefix(signature);
    const { methods, properties } = classMembers(source, node, comments);
    return {
      ...base,
      kind: 'class',
      signature: signature.replace(/\s+/g, ' '),
      methods,
      properties
    };
  }

  if (symbol.kind === 'variable') {
    const declarator = symbol.nodes[symbol.nodes.length - 1];
    const initializer = declarator.init
      ? source.slice(declarator.init.start, declarator.init.end).trim()
      : '';
    const objectNode = unwrapObjectExpression(declarator.init);
    const properties = objectNode
      ? extractObjectProperties(source, objectNode, comments)
      : [];
    return {
      ...base,
      kind: 'variable',
      initializer,
      properties
    };
  }

  return {
    ...base,
    kind: 'type-alias',
    declaration: ''
  };
}

export function extractExportsFromSource(
  filename: string,
  source: string
): ApiEntry[] {
  // Source files checked out on Windows may use CRLF. Normalize before parsing
  // so source slices and JSDoc signatures match the LF Markdown we generate.
  source = source.replace(/\r\n?/g, '\n');
  let ast: AnyNode;
  try {
    ast = parse(source, {
      sourceType: 'module',
      plugins: ['typescript', 'jsx'],
      attachComment: true
    }) as unknown as AnyNode;
  } catch (error) {
    throw new Error(
      `Failed to parse ${filename}: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }

  const comments = ast.comments as CommentNode[] | undefined;
  const symbols = new Map<string, LocalSymbol>();
  const exports: ExportRecord[] = [];
  let order = 0;
  let previousEnd = 0;

  const registerSymbol = (
    name: string,
    kind: LocalSymbol['kind'],
    node: AnyNode,
    rawDoc: string,
    declaration?: AnyNode
  ) => {
    const existing = symbols.get(name);
    if (existing) {
      existing.nodes.push(node);
      if (!existing.rawDoc && rawDoc) existing.rawDoc = rawDoc;
      if (!existing.declaration && declaration) {
        existing.declaration = declaration;
      }
      return;
    }
    symbols.set(name, {
      name,
      kind,
      nodes: [node],
      declaration,
      rawDoc,
      order: order++
    });
  };

  const registerDeclaration = (
    declaration: AnyNode,
    rawDoc: string,
    statement: AnyNode
  ): string[] => {
    if (!declaration) return [];
    if (
      declaration.type === 'FunctionDeclaration' ||
      declaration.type === 'TSDeclareFunction'
    ) {
      if (!declaration.id?.name) return [];
      registerSymbol(
        declaration.id.name,
        'function',
        declaration,
        rawDoc,
        statement
      );
      return [declaration.id.name];
    }
    if (declaration.type === 'ClassDeclaration') {
      if (!declaration.id?.name) return [];
      registerSymbol(
        declaration.id.name,
        'class',
        declaration,
        rawDoc,
        statement
      );
      return [declaration.id.name];
    }
    if (declaration.type === 'TSInterfaceDeclaration') {
      registerSymbol(
        declaration.id.name,
        'interface',
        declaration,
        rawDoc,
        statement
      );
      return [declaration.id.name];
    }
    if (declaration.type === 'TSTypeAliasDeclaration') {
      registerSymbol(
        declaration.id.name,
        'type-alias',
        declaration,
        rawDoc,
        statement
      );
      return [declaration.id.name];
    }
    if (declaration.type === 'TSEnumDeclaration') {
      registerSymbol(
        declaration.id.name,
        'enum',
        declaration,
        rawDoc,
        statement
      );
      return [declaration.id.name];
    }
    if (declaration.type === 'VariableDeclaration') {
      const names: string[] = [];
      let docForDeclarator = rawDoc;
      for (const declarator of declaration.declarations ?? []) {
        if (!declarator.id?.name) continue;
        registerSymbol(
          declarator.id.name,
          'variable',
          declarator,
          docForDeclarator,
          declaration
        );
        names.push(declarator.id.name);
        docForDeclarator = '';
      }
      return names;
    }
    return [];
  };

  for (const statement of ast.program?.body ?? []) {
    const rawDoc = findBlockComment(comments, previousEnd, statement.start);

    if (statement.type === 'FunctionDeclaration') {
      registerDeclaration(statement, rawDoc, statement);
    } else if (statement.type === 'ClassDeclaration') {
      registerDeclaration(statement, rawDoc, statement);
    } else if (statement.type === 'TSInterfaceDeclaration') {
      registerDeclaration(statement, rawDoc, statement);
    } else if (statement.type === 'TSTypeAliasDeclaration') {
      registerDeclaration(statement, rawDoc, statement);
    } else if (statement.type === 'TSEnumDeclaration') {
      registerDeclaration(statement, rawDoc, statement);
    } else if (statement.type === 'VariableDeclaration') {
      let doc = rawDoc;
      let prev = previousEnd;
      for (const declarator of statement.declarations ?? []) {
        if (!declarator.id?.name) {
          prev = declarator.end;
          continue;
        }
        const declaratorDoc =
          doc || findBlockComment(comments, prev, declarator.start);
        registerSymbol(
          declarator.id.name,
          'variable',
          declarator,
          declaratorDoc,
          statement
        );
        doc = '';
        prev = declarator.end;
      }
    } else if (statement.type === 'ExportNamedDeclaration') {
      if (statement.declaration) {
        const names = registerDeclaration(
          statement.declaration,
          rawDoc,
          statement
        );
        for (const name of names) {
          exports.push({ exportName: name, localName: name });
        }
      } else if (statement.specifiers?.length) {
        for (const specifier of statement.specifiers as ExportSpecifierNode[]) {
          if (specifier.type !== 'ExportSpecifier') continue;
          const localName = specifier.local?.name;
          const exportName =
            specifier.exported?.name ?? specifier.exported?.value ?? localName;
          if (localName && exportName) {
            exports.push({ exportName, localName });
          }
        }
      }
    } else if (statement.type === 'ExportDefaultDeclaration') {
      const declaration = statement.declaration;
      if (declaration?.type === 'Identifier') {
        if (declaration.name) {
          exports.push({
            exportName: declaration.name,
            localName: declaration.name
          });
        }
      } else {
        const names = registerDeclaration(declaration, rawDoc, statement);
        if (names.length > 0) {
          const exportedName = statement.declaration?.id?.name || names[0];
          exports.push({ exportName: exportedName, localName: names[0] });
        }
      }
    }

    previousEnd = statement.end;
  }

  // Local declarations that are never exported are not part of the public API.
  const entries: ApiEntry[] = [];
  const seenExportNames = new Set<string>();
  for (const record of exports) {
    if (seenExportNames.has(record.exportName)) continue;
    const symbol = symbols.get(record.localName);
    if (!symbol) continue;
    seenExportNames.add(record.exportName);
    entries.push(buildEntry(source, comments, record.exportName, symbol));
  }
  return entries;
}
