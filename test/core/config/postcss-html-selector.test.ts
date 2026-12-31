import postcss from 'postcss';
import {
  collectPageInfo,
  getRuleSelectors,
  matchesDescriptor
} from '../../../packages/core/src/config/postcss/postcss-html-selector';
import type { SelectorDescriptor } from '../../../packages/core/src/config/postcss/postcss-html-selector';

function getDescriptors(selector: string): SelectorDescriptor[] {
  const root = postcss.parse(`${selector} { color: red; }`);
  return getRuleSelectors(root.first);
}

describe('postcss-html-selector', () => {
  test('collects classes, ids, tags, and elements from HTML', () => {
    const page = collectPageInfo(
      '<html><body><div class="used  extra used" id="target"><span class="child">x</span></div><custom-element></custom-element></body></html>'
    );

    expect([...page.classes].sort()).toEqual(['child', 'extra', 'used']);
    expect([...page.ids]).toEqual(['target']);
    expect(page.tags.has('html')).toBe(true);
    expect(page.tags.has('body')).toBe(true);
    expect(page.tags.has('div')).toBe(true);
    expect(page.tags.has('span')).toBe(true);
    expect(page.tags.has('custom-element')).toBe(true);
    expect(page.elements.length).toBeGreaterThan(0);
  });

  test('classifies selector lists and strips pseudos, including :root', () => {
    const descriptors = getDescriptors(
      '.btn:hover, #target, div, .a.b, .used > span:nth-child(2), :root, .missing::before'
    );

    expect(
      descriptors.map(({ selector, pseudoless, kind, token, tokens }) => ({
        selector,
        pseudoless,
        kind,
        token,
        tokens
      }))
    ).toEqual([
      {
        selector: '.btn:hover',
        pseudoless: '.btn',
        kind: 'class',
        token: 'btn',
        tokens: []
      },
      {
        selector: '#target',
        pseudoless: '#target',
        kind: 'id',
        token: 'target',
        tokens: []
      },
      {
        selector: 'div',
        pseudoless: 'div',
        kind: 'tag',
        token: 'div',
        tokens: []
      },
      {
        selector: '.a.b',
        pseudoless: '.a.b',
        kind: 'compound',
        token: '',
        tokens: ['a', 'b']
      },
      {
        selector: '.used > span:nth-child(2)',
        pseudoless: '.used > span',
        kind: 'complex',
        token: '',
        tokens: []
      },
      {
        selector: ':root',
        pseudoless: '',
        kind: 'empty',
        token: '',
        tokens: []
      },
      {
        selector: '.missing::before',
        pseudoless: '.missing',
        kind: 'class',
        token: 'missing',
        tokens: []
      }
    ]);
  });

  test('matches simple, compound, and complex selectors and caches complex results', () => {
    const page = collectPageInfo(
      '<div class="used a b" id="target"><span class="child">x</span></div>'
    );
    const descriptors = getDescriptors(
      '.used, #target, div, .a.b, .used > span, .missing > span, .used > span:hover'
    );
    const [
      classDescriptor,
      idDescriptor,
      tagDescriptor,
      compoundDescriptor,
      complexDescriptor,
      missingComplexDescriptor,
      pseudoComplexDescriptor
    ] = descriptors;

    expect(matchesDescriptor(classDescriptor, page)).toBe(true);
    expect(matchesDescriptor(idDescriptor, page)).toBe(true);
    expect(matchesDescriptor(tagDescriptor, page)).toBe(true);
    expect(matchesDescriptor(compoundDescriptor, page)).toBe(true);
    expect(matchesDescriptor(complexDescriptor, page)).toBe(true);
    expect(matchesDescriptor(missingComplexDescriptor, page)).toBe(false);
    expect(matchesDescriptor(pseudoComplexDescriptor, page)).toBe(true);

    expect(page.complexMatches.get('.used > span')).toBe(true);
    expect(page.complexMatches.get('.missing > span')).toBe(false);
    expect(page.complexMatches.get('.used > span')).toBe(true);
  });

  test('reuses cached descriptors for repeated rule selectors', () => {
    const first = getDescriptors('.cached.a, #cached');
    const second = getDescriptors('.cached.a, #cached');

    expect(second).toBe(first);
    expect(second[0]).toBe(first[0]);
  });
});
