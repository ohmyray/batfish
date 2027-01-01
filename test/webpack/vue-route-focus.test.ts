/**
 * @vitest-environment jsdom
 */
import { focusRouteDestination } from '../../packages/webpack/src/vue/route-focus';

function buildPage(html: string) {
  document.body.innerHTML = html;
  (document.activeElement as HTMLElement | null)?.blur?.();
}

afterEach(() => {
  document.body.innerHTML = '';
});

test('moves focus to main content after a route change loses focus to body', () => {
  buildPage(
    '<a href="/next">Next</a><main id="main-content" tabindex="-1"><h1>Next page</h1></main>'
  );
  document.body.focus();
  expect(document.activeElement).toBe(document.body);

  expect(focusRouteDestination()).toBe(true);
  expect(document.activeElement?.id).toBe('main-content');
});

test('falls back to a main landmark and makes it programmatically focusable', () => {
  buildPage('<main><h1>Fallback</h1></main>');
  document.body.focus();

  expect(focusRouteDestination()).toBe(true);
  expect(document.activeElement?.tagName).toBe('MAIN');
  expect(document.activeElement?.getAttribute('tabindex')).toBe('-1');
});

test('supports a role=main landmark when there is no main element', () => {
  buildPage('<div role="main"><h1>Role main</h1></div>');
  document.body.focus();

  expect(focusRouteDestination()).toBe(true);
  expect(document.activeElement?.getAttribute('role')).toBe('main');
});

test('does not steal focus that the page or user placed elsewhere', () => {
  buildPage(
    '<input id="search" /><main id="main-content" tabindex="-1"></main>'
  );
  const input = document.getElementById('search') as HTMLInputElement;
  input.focus();

  expect(focusRouteDestination()).toBe(false);
  expect(document.activeElement).toBe(input);
});

test('returns false when the new page has no main landmark', () => {
  buildPage('<div><h1>No landmark</h1></div>');
  document.body.focus();

  expect(focusRouteDestination()).toBe(false);
});
