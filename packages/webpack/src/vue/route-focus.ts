/**
 * After a client-side route change removes the previously focused link, move
 * keyboard focus to the new page's main landmark instead of leaving it on
 * `document.body` (where the next Tab would restart at the skip link).
 *
 * Only takes over when focus has already fallen back to the body, so any focus
 * the user or a page deliberately placed elsewhere is preserved.
 */
export function focusRouteDestination(
  doc: Document | undefined = typeof document === 'undefined'
    ? undefined
    : document
): boolean {
  if (!doc) return false;
  const active = doc.activeElement;
  if (active && active !== doc.body) return false;

  const target =
    doc.getElementById('main-content') ||
    doc.querySelector('main, [role="main"]');
  if (!target) return false;

  if (!target.hasAttribute('tabindex')) {
    target.setAttribute('tabindex', '-1');
  }
  (target as HTMLElement).focus({ preventScroll: true });
  return doc.activeElement === target;
}
