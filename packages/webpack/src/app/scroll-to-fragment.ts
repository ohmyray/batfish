// Check the current location for a hash, and if there is one try to scroll to it.
export function scrollToFragment() {
  const fragment = window.location.hash;
  if (!fragment) return;
  let id = fragment.slice(1);
  try {
    id = decodeURIComponent(id);
  } catch (error) {
    return;
  }
  const element = document.getElementById(id);
  if (element) {
    element.scrollIntoView();
  }
}
