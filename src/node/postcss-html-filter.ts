'use strict';

import cheerio from 'cheerio';
import postcss from 'postcss';
import postcssDiscardEmpty from 'postcss-discard-empty';
import postcssDiscardUnused from 'postcss-discard-unused';
import selectorParser from 'postcss-selector-parser';

type HtmlFilterOptions = { html: string };

const SIMPLE_CLASS_SELECTOR = /^\.[A-Za-z_][A-Za-z0-9_-]*$/;
const SIMPLE_ID_SELECTOR = /^#[A-Za-z_][A-Za-z0-9_-]*$/;
const SIMPLE_TAG_SELECTOR = /^[A-Za-z][A-Za-z0-9_-]*$/;
const COMPOUND_CLASS_SELECTOR = /^(?:\.[A-Za-z_][A-Za-z0-9_-]*)+$/;

// Stripping pseudos is pure for a given selector, so reuse the result across
// every page that shares the same stylesheet.
const pseudolessSelectorCache = new Map<string, string>();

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

function createHtmlFilterPlugin(options: HtmlFilterOptions) {
  const query = cheerio.load(options.html);
  const selectorCache = new Map<string, boolean>();
  const documentClasses = new Set<string>();
  const documentIds = new Set<string>();
  const documentTags = new Set<string>();

  // Walk the parsed tree directly instead of running several Cheerio
  // selector queries just to collect class, id, and tag names.
  const pending: any[] = [query.root()[0]];
  while (pending.length > 0) {
    const node = pending.pop();
    if (!node) continue;
    if (node.type === 'tag' && node.attribs) {
      if (node.name) documentTags.add(node.name);
      const classAttribute = node.attribs.class;
      if (classAttribute) {
        classAttribute.split(/[ \t\r\n\f]+/).forEach((className: string) => {
          if (className) documentClasses.add(className);
        });
      }
      const id = node.attribs.id;
      if (id) documentIds.add(id);
    }
    if (node.children) {
      for (let i = 0; i < node.children.length; i++) {
        pending.push(node.children[i]);
      }
    }
  }

  const matches = (pseudolessSelector: string, selector: string) => {
    const cached = selectorCache.get(pseudolessSelector);
    if (cached !== undefined) return cached;
    let matched;
    if (SIMPLE_CLASS_SELECTOR.test(pseudolessSelector)) {
      matched = documentClasses.has(pseudolessSelector.slice(1));
    } else if (SIMPLE_ID_SELECTOR.test(pseudolessSelector)) {
      matched = documentIds.has(pseudolessSelector.slice(1));
    } else if (SIMPLE_TAG_SELECTOR.test(pseudolessSelector)) {
      matched = documentTags.has(pseudolessSelector.toLowerCase());
    } else if (COMPOUND_CLASS_SELECTOR.test(pseudolessSelector)) {
      const classes = pseudolessSelector.slice(1).split('.');
      matched = classes.every((className) => documentClasses.has(className));
    } else {
      let matchingElements;
      try {
        matchingElements = query(pseudolessSelector);
      } catch (cheerioError) {
        throw new Error(
          `Cheerio failed to interpret the following selector:\n  ${selector}`
        );
      }
      matched = matchingElements.length !== 0;
    }
    selectorCache.set(pseudolessSelector, matched);
    return matched;
  };

  return {
    postcssPlugin: 'postcss-html-filter',
    Once(root: any) {
      root.walkRules((rule: any) => {
        // Keep all keyframe selectors.
        if (/keyframes/.test((rule.parent && rule.parent.name) || '')) return;

        const cleanedSelectors: string[] = [];
        rule.selectors.forEach((selector: string) => {
          // Parsing selectors with selector-parser is the hottest part of
          // filtering. Plain selectors without pseudos are already in the
          // form we need to match against the HTML.
          let pseudolessSelector = selector;
          if (selector.includes(':')) {
            pseudolessSelector = removePseudos(selector);
          }

          if (!pseudolessSelector) {
            cleanedSelectors.push(selector);
            return;
          }
          if (matches(pseudolessSelector, selector)) {
            cleanedSelectors.push(selector);
          }
        });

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

// Keep the same shape as @mapbox/postcss-html-filter: a PostCSS plugin
// factory that also discards empty at-rules and unused keyframes/font-faces.
function postcssHtmlFilter(options: HtmlFilterOptions) {
  return postcss([
    createHtmlFilterPlugin(options),
    postcssDiscardEmpty,
    postcssDiscardUnused
  ]);
}
(postcssHtmlFilter as any).postcss = true;

export default postcssHtmlFilter;
