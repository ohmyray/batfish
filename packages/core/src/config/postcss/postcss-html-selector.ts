import { parseDocument } from 'htmlparser2';
import { compile as compileSelector } from 'css-select';
import selectorParser from 'postcss-selector-parser';

export type PageInfo = {
  classes: Set<string>;
  ids: Set<string>;
  tags: Set<string>;
  elements: any[];
  complexMatches: Map<string, boolean>;
};

export type SelectorDescriptor = {
  selector: string;
  pseudoless: string;
  kind: 'empty' | 'class' | 'id' | 'tag' | 'compound' | 'complex';
  token: string;
  tokens: string[];
  requiredClasses: string[];
  requiredIds: string[];
  requiredTags: string[];
};

const SIMPLE_CLASS_SELECTOR = /^\.[A-Za-z_][A-Za-z0-9_-]*$/;
const SIMPLE_ID_SELECTOR = /^#[A-Za-z_][A-Za-z0-9_-]*$/;
const SIMPLE_TAG_SELECTOR = /^[A-Za-z][A-Za-z0-9_-]*$/;
const COMPOUND_CLASS_SELECTOR = /^(?:\.[A-Za-z_][A-Za-z0-9_-]*)+$/;

// Stripping pseudos is pure for a given selector, so reuse the result across
// every page that shares the same stylesheet.
const pseudolessSelectorCache = new Map<string, string>();
// Complex selectors are compiled once and then tested against each page's
// elements, avoiding repeated selector parsing for every HTML file.
const compiledSelectorCache = new Map<string, (element: any) => boolean>();
// A selector's classification never changes, so keep it alongside the caches
// above instead of re-testing four regular expressions for every page.
const selectorDescriptorCache = new Map<string, SelectorDescriptor>();
// Stylesheets repeat the same rule selector on every page; split it once.
const ruleSelectorsCache = new Map<string, SelectorDescriptor[]>();

function getCompiledSelector(selector: string) {
  let compiled = compiledSelectorCache.get(selector);
  if (!compiled) {
    compiled = compileSelector(selector);
    if (compiledSelectorCache.size >= 10000) {
      compiledSelectorCache.clear();
    }
    compiledSelectorCache.set(selector, compiled);
  }
  return compiled;
}

function removePseudos(selector: string): string {
  const cached = pseudolessSelectorCache.get(selector);
  if (cached !== undefined) return cached;
  const pseudolessSelector = selectorParser((parsedSelector) => {
    parsedSelector.walkPseudos((pseudo) => {
      // Keep all :root selectors.
      if (pseudo.value === 'root') {
        return;
      }
      pseudo.remove();
    });
  }).processSync(selector);
  if (pseudolessSelectorCache.size >= 10000) {
    pseudolessSelectorCache.clear();
  }
  pseudolessSelectorCache.set(selector, pseudolessSelector);
  return pseudolessSelector;
}

function collectSelectorRequirements(selector: string) {
  const classes = new Set<string>();
  const ids = new Set<string>();
  const tags = new Set<string>();
  try {
    selectorParser((root: any) => {
      root.walk((node: any) => {
        if (node.type === 'class') classes.add(node.value);
        else if (node.type === 'id') ids.add(node.value);
        else if (node.type === 'tag') tags.add(node.value.toLowerCase());
      });
    }).processSync(selector);
  } catch (parseError) {
    // Fall back to the compiled selector when the lightweight pre-check can't
    // parse the selector.
    return {
      requiredClasses: [] as string[],
      requiredIds: [] as string[],
      requiredTags: [] as string[]
    };
  }
  return {
    requiredClasses: [...classes],
    requiredIds: [...ids],
    requiredTags: [...tags]
  };
}

function createSelectorDescriptor(selector: string): SelectorDescriptor {
  const cached = selectorDescriptorCache.get(selector);
  if (cached) return cached;

  // Parsing selectors with selector-parser is the hottest part of
  // filtering. Plain selectors without pseudos are already in the
  // form we need to match against the HTML.
  let pseudoless = selector;
  if (selector.includes(':')) {
    pseudoless = removePseudos(selector);
  }

  const descriptor: SelectorDescriptor = {
    selector,
    pseudoless,
    kind: 'empty',
    token: '',
    tokens: [],
    requiredClasses: [],
    requiredIds: [],
    requiredTags: []
  };
  if (!pseudoless) {
    descriptor.kind = 'empty';
  } else if (SIMPLE_CLASS_SELECTOR.test(pseudoless)) {
    descriptor.kind = 'class';
    descriptor.token = pseudoless.slice(1);
  } else if (SIMPLE_ID_SELECTOR.test(pseudoless)) {
    descriptor.kind = 'id';
    descriptor.token = pseudoless.slice(1);
  } else if (SIMPLE_TAG_SELECTOR.test(pseudoless)) {
    descriptor.kind = 'tag';
    descriptor.token = pseudoless.toLowerCase();
  } else if (COMPOUND_CLASS_SELECTOR.test(pseudoless)) {
    descriptor.kind = 'compound';
    descriptor.tokens = pseudoless.slice(1).split('.');
  } else {
    descriptor.kind = 'complex';
    const requirements = collectSelectorRequirements(pseudoless);
    descriptor.requiredClasses = requirements.requiredClasses;
    descriptor.requiredIds = requirements.requiredIds;
    descriptor.requiredTags = requirements.requiredTags;
  }

  if (selectorDescriptorCache.size >= 10000) {
    selectorDescriptorCache.clear();
  }
  selectorDescriptorCache.set(selector, descriptor);
  return descriptor;
}

export function getRuleSelectors(rule: any): SelectorDescriptor[] {
  const key: string = rule.selector;
  let descriptors = ruleSelectorsCache.get(key);
  if (!descriptors) {
    descriptors = (rule.selectors as string[]).map(createSelectorDescriptor);
    if (ruleSelectorsCache.size >= 10000) {
      ruleSelectorsCache.clear();
    }
    ruleSelectorsCache.set(key, descriptors);
  }
  return descriptors;
}

export function collectPageInfo(html: string): PageInfo {
  const document = parseDocument(html);
  const classes = new Set<string>();
  const ids = new Set<string>();
  const tags = new Set<string>();
  const elements: any[] = [];

  // Walk the parsed tree directly instead of running several selector
  // queries just to collect class, id, and tag names.
  const pending: any[] = [document];
  while (pending.length > 0) {
    const node = pending.pop();
    if (!node) continue;
    if (node.type === 'tag' && node.attribs) {
      if (node.name) tags.add(node.name);
      const classAttribute = node.attribs.class;
      if (classAttribute) {
        classAttribute.split(/[ \t\r\n\f]+/).forEach((className: string) => {
          if (className) classes.add(className);
        });
      }
      const id = node.attribs.id;
      if (id) ids.add(id);
    }
    if (node.attribs && node.name) {
      elements.push(node);
    }
    if (node.children) {
      for (let i = 0; i < node.children.length; i++) {
        pending.push(node.children[i]);
      }
    }
  }

  return { classes, ids, tags, elements, complexMatches: new Map() };
}

export function matchesDescriptor(
  descriptor: SelectorDescriptor,
  page: PageInfo
) {
  switch (descriptor.kind) {
    case 'empty':
      return true;
    case 'class':
      return page.classes.has(descriptor.token);
    case 'id':
      return page.ids.has(descriptor.token);
    case 'tag':
      return page.tags.has(descriptor.token);
    case 'compound':
      return descriptor.tokens.every((className) =>
        page.classes.has(className)
      );
    case 'complex': {
      const cached = page.complexMatches.get(descriptor.pseudoless);
      if (cached !== undefined) return cached;
      for (const className of descriptor.requiredClasses) {
        if (!page.classes.has(className)) {
          page.complexMatches.set(descriptor.pseudoless, false);
          return false;
        }
      }
      for (const id of descriptor.requiredIds) {
        if (!page.ids.has(id)) {
          page.complexMatches.set(descriptor.pseudoless, false);
          return false;
        }
      }
      for (const tag of descriptor.requiredTags) {
        if (!page.tags.has(tag)) {
          page.complexMatches.set(descriptor.pseudoless, false);
          return false;
        }
      }
      let compiled: (element: any) => boolean;
      try {
        compiled = getCompiledSelector(descriptor.pseudoless);
      } catch (selectorError) {
        throw new Error(
          `Cheerio failed to interpret the following selector:\n  ${descriptor.selector}`
        );
      }
      const matched = page.elements.some((element) => compiled(element));
      page.complexMatches.set(descriptor.pseudoless, matched);
      return matched;
    }
  }
}
