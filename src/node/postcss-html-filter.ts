'use strict';

import cheerio from 'cheerio';
import postcss from 'postcss';
import postcssDiscardEmpty from 'postcss-discard-empty';
import postcssDiscardUnused from 'postcss-discard-unused';
import selectorParser from 'postcss-selector-parser';

type HtmlFilterOptions = { html: string };

function createHtmlFilterPlugin(options: HtmlFilterOptions) {
  const query = cheerio.load(options.html);
  const selectorCache = new Map<string, boolean>();

  const matches = (pseudolessSelector: string, selector: string) => {
    const cached = selectorCache.get(pseudolessSelector);
    if (cached !== undefined) return cached;
    let matchingElements;
    try {
      matchingElements = query(pseudolessSelector);
    } catch (cheerioError) {
      throw new Error(
        `Cheerio failed to interpret the following selector:\n  ${selector}`
      );
    }
    const matched = matchingElements.length !== 0;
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
