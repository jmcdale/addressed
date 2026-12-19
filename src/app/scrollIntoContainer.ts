/**
 * Scrolls a container just enough to show something inside it. If it doesn't fit, its top left
 * shows. The browser's own scrollIntoView would also move the page.
 */
export function scrollIntoContainer(container: Element, target: Element) {
  const visible = container.getBoundingClientRect();
  const { top, bottom, left, right } = target.getBoundingClientRect();
  container.scrollTop += distance(top, bottom, visible.top, visible.bottom);
  container.scrollLeft += distance(left, right, visible.left, visible.right);
}

function distance(start: number, end: number, visibleStart: number, visibleEnd: number): number {
  if (start < visibleStart) return start - visibleStart;
  return end > visibleEnd ? Math.min(end - visibleEnd, start - visibleStart) : 0;
}
