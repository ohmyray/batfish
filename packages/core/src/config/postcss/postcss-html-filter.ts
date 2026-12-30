import { createRequire } from 'node:module';

import fs from 'fs';
import path from 'path';
import { parseDocument } from 'htmlparser2';
import { compile as compileSelector } from 'css-select';
import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';

const require = createRequire(import.meta.url);

type HtmlFilterOptions = { html: string };
type CssHtmlFilterOptions = { cssPath?: string };

type PageInfo = {
  classes: Set<string>;
  ids: Set<string>;
  tags: Set<string>;
  elements: any[];
  complexMatches: Map<string, boolean>;
};

type SelectorDescriptor = {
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

function getRuleSelectors(rule: any): SelectorDescriptor[] {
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

function collectPageInfo(html: string): PageInfo {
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

function matchesDescriptor(descriptor: SelectorDescriptor, page: PageInfo) {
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

function createHtmlFilterPlugin(options: HtmlFilterOptions) {
  const page = collectPageInfo(options.html);

  return {
    postcssPlugin: 'postcss-html-filter',
    Once(root: any) {
      root.walkRules((rule: any) => {
        // Keep all keyframe selectors.
        if (/keyframes/.test((rule.parent && rule.parent.name) || '')) return;

        const cleanedSelectors: string[] = [];
        for (const descriptor of getRuleSelectors(rule)) {
          if (matchesDescriptor(descriptor, page)) {
            cleanedSelectors.push(descriptor.selector);
          }
        }

        // Remove the rule if it no longer has applicable selectors.
        if (cleanedSelectors.length === 0) {
          rule.remove();
        } else {
          rule.selector = cleanedSelectors.join(', ');
        }
      });
      return root;
    }
  };
}

function containsNestedContainer(nodes: any[]): boolean {
  for (const node of nodes) {
    if (node.type === 'rule' || node.type === 'atrule') return true;
  }
  return false;
}

// Build the filtered stylesheet from the stylesheet AST, cloning only the
// rules that apply to this page. The full stylesheet is never cloned or
// traversed by PostCSS's stringifier for each page.
function copyFilteredNodes(
  sourceNodes: any[],
  outputContainer: any,
  page: PageInfo
) {
  for (const node of sourceNodes) {
    if (node.type === 'rule') {
      const cleanedSelectors: string[] = [];
      for (const descriptor of getRuleSelectors(node)) {
        if (matchesDescriptor(descriptor, page)) {
          cleanedSelectors.push(descriptor.selector);
        }
      }
      if (cleanedSelectors.length === 0) continue;

      if (node.nodes && containsNestedContainer(node.nodes)) {
        const clone = node.clone({ nodes: [] });
        clone.selector = cleanedSelectors.join(', ');
        copyFilteredNodes(node.nodes, clone, page);
        outputContainer.append(clone);
      } else {
        const clone = node.clone();
        clone.selector = cleanedSelectors.join(', ');
        outputContainer.append(clone);
      }
    } else if (node.type === 'atrule') {
      if (!node.nodes || /keyframes/.test(node.name)) {
        outputContainer.append(node.clone());
      } else {
        const clone = node.clone({ nodes: [] });
        copyFilteredNodes(node.nodes, clone, page);
        outputContainer.append(clone);
      }
    } else {
      outputContainer.append(node.clone());
    }
  }
}

// Equivalent to postcss-discard-empty, operating only on the small filtered
// tree instead of running a full PostCSS processor for every page.
function discardEmptyNodes(container: any) {
  if (!container.nodes) return;
  for (const node of container.nodes.slice()) {
    if (node.nodes) discardEmptyNodes(node);
    if (
      (node.type === 'decl' && !node.value && !node.prop.startsWith('--')) ||
      (node.type === 'rule' && !node.selector) ||
      (node.nodes &&
        node.nodes.length === 0 &&
        !(node.type === 'atrule' && node.name === 'layer')) ||
      (node.type === 'atrule' &&
        ((!node.nodes && !node.params) ||
          (!node.params && !(node.nodes && node.nodes.length))))
    ) {
      node.remove();
    }
  }
}

// Equivalent to postcss-discard-unused, operating on the filtered tree.
function discardUnusedNodes(root: any) {
  const { comma, space } = (postcss as any).list;
  const splitValues = (node: any) => {
    let values: string[] = [];
    for (const value of comma(node.value)) {
      values = values.concat(space(value));
    }
    return values;
  };

  const counterStyleAtRules: any[] = [];
  const counterStyleValues: string[] = [];
  const keyframesAtRules: any[] = [];
  const keyframesValues: string[] = [];
  const namespaceAtRules: any[] = [];
  const namespaceRules: any[] = [];
  const fontAtRules: any[] = [];
  const fontValues: string[] = [];

  root.walk((node: any) => {
    if (node.type === 'rule' && node.selector.includes('|')) {
      if (node.selector.includes('[')) {
        selectorParser((ast) => {
          ast.walkAttributes(({ namespace }) => {
            namespaceRules.push(namespace);
          });
        }).processSync(node.selector);
      } else {
        namespaceRules.push(node.selector.split('|')[0]);
      }
      return;
    }

    if (node.type === 'decl') {
      if (/list-style|system/.test(node.prop)) {
        counterStyleValues.push(...splitValues(node));
      }
      if (
        node.parent &&
        node.parent.type === 'rule' &&
        /font(|-family)/.test(node.prop)
      ) {
        fontValues.push(...comma(node.value.toLowerCase()));
      }
      if (/animation/.test(node.prop)) {
        keyframesValues.push(...splitValues(node));
      }
      return;
    }

    if (node.type === 'atrule') {
      if (/counter-style/.test(node.name)) {
        counterStyleAtRules.push(node);
      }
      if (node.name === 'font-face' && node.nodes) {
        fontAtRules.push(node);
      }
      if (/keyframes/.test(node.name)) {
        keyframesAtRules.push(node);
      }
      if (node.name === 'namespace') {
        namespaceAtRules.push(node);
      }
    }
  });

  const uniqueCounterStyleValues = new Set(counterStyleValues);
  counterStyleAtRules.forEach((atRule) => {
    if (!uniqueCounterStyleValues.has(atRule.params)) atRule.remove();
  });

  const uniqueKeyframesValues = new Set(keyframesValues);
  keyframesAtRules.forEach((atRule) => {
    if (!uniqueKeyframesValues.has(atRule.params)) atRule.remove();
  });

  const uniqueFontValues = [...new Set(fontValues)];
  for (const atRule of fontAtRules) {
    if (!atRule.nodes) continue;
    const families = atRule.nodes.filter(
      (node: any) => node.type === 'decl' && node.prop === 'font-family'
    );
    if (families.length === 0) atRule.remove();
    for (const family of families) {
      const hasFont = comma((family.value as string).toLowerCase()).some(
        (font: string) =>
          uniqueFontValues.some((used: string) => used.includes(font))
      );
      if (!hasFont) atRule.remove();
    }
  }

  const uniqueNamespaceRules = new Set(namespaceRules);
  for (const atRule of namespaceAtRules) {
    const parts = (atRule.params as string).split(' ').filter(Boolean);
    if (parts.length === 1) return;
    if (!uniqueNamespaceRules.has(parts[0]) && !uniqueNamespaceRules.has('*')) {
      atRule.remove();
    }
  }
}

function areDirectFilterChildrenSupported(nodes: any[]): boolean {
  for (const child of nodes) {
    if (child.type === 'comment') continue;
    if (child.type === 'rule') {
      if (child.nodes && containsNestedContainer(child.nodes)) return false;
      if (child.nodes) {
        for (const grandChild of child.nodes) {
          if (grandChild.type === 'comment') continue;
          if (grandChild.type !== 'decl') return false;
          if (!grandChild.value && !grandChild.prop.startsWith('--')) {
            return false;
          }
        }
      }
      continue;
    }
    if (child.type === 'atrule') {
      if (!child.nodes) return false;
      if (/keyframes/i.test(child.name)) return false;
      if (/font-face|counter-style|namespace/i.test(child.name)) return false;
      if (!areDirectFilterChildrenSupported(child.nodes)) return false;
      continue;
    }
    return false;
  }
  return true;
}

function supportsDirectFilterSerialization(nodes: any[]): boolean {
  for (const node of nodes) {
    if (node.type === 'comment') continue;
    if (node.type === 'rule') {
      if (node.nodes && containsNestedContainer(node.nodes)) return false;
      if (node.nodes) {
        for (const child of node.nodes) {
          if (child.type === 'comment') continue;
          if (child.type !== 'decl') return false;
          if (!child.value && !child.prop.startsWith('--')) return false;
        }
      }
      continue;
    }
    if (node.type === 'atrule') {
      if (!node.nodes) return false;
      if (/keyframes/i.test(node.name)) continue;
      if (/font-face|counter-style|namespace/i.test(node.name)) return false;
      if (!areDirectFilterChildrenSupported(node.nodes)) return false;
      continue;
    }
    return false;
  }
  return true;
}

type DirectSerializer = (page: PageInfo) => string | undefined;

// Serialize filtered rules directly into a string instead of cloning each
// matched rule into a new PostCSS tree and stringifying that tree for every
// page. Serialized rule text is cached per selector subset, which lets pages
// sharing a selector match reuse the same output fragment.
function createDirectFilterSerializer(
  cssRoot: any,
  topLevelNodes: any[],
  hasKeyframesCandidates: boolean
): DirectSerializer | undefined {
  if (!supportsDirectFilterSerialization(topLevelNodes)) return undefined;
  const { comma, space } = (postcss as any).list;
  const ruleBodyCache = new WeakMap<any, Map<string, string>>();
  const wrapperCache = new WeakMap<
    any,
    { prefix: string; suffix: string } | null
  >();
  const keyframeBodyCache = new WeakMap<any, string>();
  const rootAfter = (cssRoot.raws && cssRoot.raws.after) || '';

  const getRuleBody = (rule: any, selector: string): string => {
    let cache = ruleBodyCache.get(rule);
    if (!cache) {
      cache = new Map();
      ruleBodyCache.set(rule, cache);
    }
    const cached = cache.get(selector);
    if (cached !== undefined) return cached;
    let text: string;
    if (selector === rule.selector) {
      text = rule.toString();
    } else {
      const originalSelector = rule.selector;
      rule.selector = selector;
      try {
        text = rule.toString();
      } finally {
        rule.selector = originalSelector;
      }
    }
    cache.set(selector, text);
    return text;
  };

  const getAtRuleWrapper = (
    atRule: any
  ): { prefix: string; suffix: string } | null => {
    if (wrapperCache.has(atRule)) return wrapperCache.get(atRule)!;
    const empty = atRule.clone({ nodes: [] }).toString();
    const after = atRule.raws.after || '';
    const suffix = `${after}}`;
    const wrapper = empty.endsWith(suffix)
      ? { prefix: empty.slice(0, empty.length - suffix.length), suffix }
      : null;
    wrapperCache.set(atRule, wrapper);
    return wrapper;
  };

  const getKeyframeBody = (atRule: any): string => {
    const cached = keyframeBodyCache.get(atRule);
    if (cached !== undefined) return cached;
    const body = atRule.toString();
    keyframeBodyCache.set(atRule, body);
    return body;
  };

  const serializeNodes = (
    nodes: any[],
    page: PageInfo,
    segments: Array<string | { keyframes: any }>,
    animationValues: string[]
  ): number => {
    let count = 0;
    for (const node of nodes) {
      if (node.type === 'rule') {
        const cleanedSelectors: string[] = [];
        for (const descriptor of getRuleSelectors(node)) {
          if (matchesDescriptor(descriptor, page)) {
            cleanedSelectors.push(descriptor.selector);
          }
        }
        if (cleanedSelectors.length === 0) continue;
        if (!node.nodes || node.nodes.length === 0) continue;
        if (hasKeyframesCandidates) {
          for (const child of node.nodes) {
            if (child.type === 'decl' && /animation/.test(child.prop)) {
              for (const value of comma(child.value)) {
                animationValues.push(...space(value));
              }
            }
          }
        }
        const body = getRuleBody(node, cleanedSelectors.join(', '));
        segments.push(`${node.raws.before || ''}${body}`);
        count += 1;
      } else if (node.type === 'atrule') {
        if (!node.nodes) continue;
        if (/keyframes/i.test(node.name)) {
          segments.push({ keyframes: node });
          count += 1;
          continue;
        }
        const wrapper = getAtRuleWrapper(node);
        if (!wrapper) return -1;
        const childSegments: Array<string | { keyframes: any }> = [];
        const childCount = serializeNodes(
          node.nodes,
          page,
          childSegments,
          animationValues
        );
        if (childCount < 0) return -1;
        if (childCount === 0) {
          if (node.name === 'layer' && node.params) {
            segments.push(
              `${node.raws.before || ''}${wrapper.prefix}${wrapper.suffix}`
            );
            count += 1;
          }
          continue;
        }
        segments.push(`${node.raws.before || ''}${wrapper.prefix}`);
        segments.push(...childSegments);
        segments.push(wrapper.suffix);
        count += 1;
      } else if (node.type === 'comment') {
        segments.push(`${node.raws.before || ''}${node.toString()}`);
        count += 1;
      } else {
        return -1;
      }
    }
    return count;
  };

  return (page: PageInfo): string | undefined => {
    const segments: Array<string | { keyframes: any }> = [];
    const animationValues: string[] = [];
    const count = serializeNodes(
      topLevelNodes,
      page,
      segments,
      animationValues
    );
    if (count < 0) return undefined;
    const usedKeyframes = hasKeyframesCandidates
      ? new Set(animationValues)
      : undefined;
    const output: string[] = [];
    for (const segment of segments) {
      if (typeof segment === 'string') {
        output.push(segment);
      } else {
        const atRule = segment.keyframes;
        if (usedKeyframes && usedKeyframes.has(atRule.params)) {
          output.push(`${atRule.raws.before || ''}${getKeyframeBody(atRule)}`);
        }
      }
    }
    return output.join('') + rootAfter;
  };
}

// Prepare a fast page filter for a parsed stylesheet. Unlike the PostCSS
// plugin above, this builds a small output tree per page and applies the same
// selector filtering and discard semantics without cloning the whole CSS AST.
function createCssHtmlFilter(cssRoot: any, options: CssHtmlFilterOptions = {}) {
  let hasUnusedAtRuleCandidates = false;
  let hasKeyframesCandidates = false;
  let hasSourceMapAnnotation = false;
  cssRoot.walkAtRules((atRule: any) => {
    if (/keyframes/.test(atRule.name)) {
      hasKeyframesCandidates = true;
    }
    if (
      /keyframes/.test(atRule.name) ||
      /counter-style/.test(atRule.name) ||
      atRule.name === 'font-face' ||
      atRule.name === 'namespace'
    ) {
      hasUnusedAtRuleCandidates = true;
    }
  });
  const topLevelNodes = (cssRoot.nodes || []).filter((node: any) => {
    if (
      node.type === 'comment' &&
      node.text.startsWith('# sourceMappingURL=')
    ) {
      hasSourceMapAnnotation = true;
      return false;
    }
    return true;
  });
  const sourceMapAnnotation =
    hasSourceMapAnnotation &&
    options.cssPath &&
    fs.existsSync(`${options.cssPath}.map`)
      ? `\n/*# sourceMappingURL=${path.basename(options.cssPath)}.map */`
      : '';

  const directSerializer = createDirectFilterSerializer(
    cssRoot,
    topLevelNodes,
    hasKeyframesCandidates
  );
  return (html: string): string => {
    const page = collectPageInfo(html);
    if (directSerializer) {
      const directOutput = directSerializer(page);
      if (directOutput !== undefined) {
        return directOutput + sourceMapAnnotation;
      }
    }
    const outputRoot: any = postcss.root();
    outputRoot.raws = { ...(cssRoot.raws || {}) };
    copyFilteredNodes(topLevelNodes, outputRoot, page);
    discardEmptyNodes(outputRoot);
    if (hasUnusedAtRuleCandidates) {
      discardUnusedNodes(outputRoot);
    }
    return outputRoot.toString() + sourceMapAnnotation;
  };
}

// Keep the same shape as @mapbox/postcss-html-filter: a PostCSS plugin
// factory that also discards empty at-rules and unused keyframes/font-faces.
function postcssHtmlFilter(options: HtmlFilterOptions) {
  // The fast page filter used by inlineCss does not need these plugins; load
  // them lazily so worker startup doesn't pay for the plugin API.
  const postcssDiscardEmpty = require('postcss-discard-empty');
  const postcssDiscardUnused = require('postcss-discard-unused');
  return postcss([
    createHtmlFilterPlugin(options),
    postcssDiscardEmpty,
    postcssDiscardUnused
  ]);
}
(postcssHtmlFilter as any).postcss = true;

export { createCssHtmlFilter };
export default postcssHtmlFilter;
