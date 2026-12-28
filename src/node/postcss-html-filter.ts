'use strict';

import cheerio from 'cheerio';
import postcss from 'postcss';
import postcssDiscardEmpty from 'postcss-discard-empty';
import postcssDiscardUnused from 'postcss-discard-unused';
import selectorParser from 'postcss-selector-parser';

type HtmlFilterOptions = { html: string };

const SIMPLE_CLASS_SELECTOR = /^\.[A-Za-z_][A-Za-z0-9_-]*$/;
const SIMPLE_ID_SELECTOR = /^#[A-Za-z_][A-Za-z0-9_-]*$/;

function createHtmlFilterPlugin(options: HtmlFilterOptions) {
  const query = cheerio.load(options.html);
  const selectorCache = new Map<string, boolean>();
  const documentClasses = new Set<string>();
  const documentIds = new Set<string>();

  query('[class]').each((_index, element) => {
    const classAttribute = query(element).attr('class');
    if (!classAttribute) return;
    classAttribute.split(/[ \t\r\n\f]+/).forEach((className) => {
      if (className) documentClasses.add(className);
    });
  });
  query('[id]').each((_index, element) => {
    const id = query(element).attr('id');
    if (id) documentIds.add(id);
  });

  const matches = (pseudolessSelector: string, selector: string) => {
    const cached = selectorCache.get(pseudolessSelector);
    if (cached !== undefined) return cached;
    let matched;
    if (SIMPLE_CLASS_SELECTOR.test(pseudolessSelector)) {
      matched = documentClasses.has(pseudolessSelector.slice(1));
    } else if (SIMPLE_ID_SELECTOR.test(pseudolessSelector)) {
      matched = documentIds.has(pseudolessSelector.slice(1));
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
            pseudolessSelector = selectorParser((parsedSelector) => {
              parsedSelector.walkPseudos((pseudo) => {
                // Keep all :root selectors.
                if (pseudo.value === 'root') {
                  return;
                }
                pseudo.remove();
              });
            }).processSync(selector);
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
