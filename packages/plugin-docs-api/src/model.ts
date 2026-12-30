export interface JsDocParam {
  name: string;
  type?: string;
  description: string;
  optional: boolean;
}

export interface JsDocReturn {
  type?: string;
  description: string;
}

export interface ParsedJsDoc {
  description: string;
  params: JsDocParam[];
  returns?: JsDocReturn;
  throws: string[];
  examples: string[];
  see: string[];
  deprecated?: string;
  since?: string;
  name?: string;
  internal: boolean;
}

export interface EnumMemberDoc {
  name: string;
  value: string;
  description: string;
}

export interface InterfaceMemberDoc {
  name: string;
  type: string;
  description: string;
}

export interface ObjectPropertyDoc {
  name: string;
  value: string;
  description: string;
}

interface ApiEntryBase {
  name: string;
  exportName: string;
  description: string;
  params: JsDocParam[];
  returns?: JsDocReturn;
  throws: string[];
  examples: string[];
  see: string[];
  deprecated?: string;
  since?: string;
  internal: boolean;
}

export interface EnumApiEntry extends ApiEntryBase {
  kind: 'enum';
  members: EnumMemberDoc[];
}

export interface InterfaceApiEntry extends ApiEntryBase {
  kind: 'interface';
  extends: string[];
  members: InterfaceMemberDoc[];
}

export interface TypeAliasApiEntry extends ApiEntryBase {
  kind: 'type-alias';
  declaration: string;
}

export interface VariableApiEntry extends ApiEntryBase {
  kind: 'variable';
  initializer: string;
  properties: ObjectPropertyDoc[];
}

export interface FunctionApiEntry extends ApiEntryBase {
  kind: 'function';
  signatures: string[];
}

export interface ClassMemberDoc {
  name: string;
  signature: string;
  description: string;
}

export interface ClassApiEntry extends ApiEntryBase {
  kind: 'class';
  signature: string;
  methods: ClassMemberDoc[];
  properties: ClassMemberDoc[];
}

export type ApiEntry =
  | EnumApiEntry
  | InterfaceApiEntry
  | TypeAliasApiEntry
  | VariableApiEntry
  | FunctionApiEntry
  | ClassApiEntry;

export interface DocSourceConfig {
  file: string;
  include?: string[];
}

export interface DocSectionDefinition {
  title: string;
  description?: string;
  sources: DocSourceConfig[];
}

export interface DocPageDefinition {
  name: string;
  page: string;
  output: string;
  description?: string;
  sections: DocSectionDefinition[];
}

export interface DocumentationConfig {
  toc: DocPageDefinition[];
}
