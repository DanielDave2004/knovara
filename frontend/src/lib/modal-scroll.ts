let locks = 0;
let restore: (() => void) | undefined;
export function lockModalScroll() {
  if (locks++ === 0) {
    const root = document.documentElement;
    const body = document.body;
    const overflow = root.style.overflow;
    const bodyOverflow = body.style.overflow;
    const padding = root.style.paddingRight;
    const width = window.innerWidth - root.clientWidth;
    if (!CSS.supports("scrollbar-gutter", "stable") && width > 0)
      root.style.paddingRight = `${(parseFloat(getComputedStyle(root).paddingRight) || 0) + width}px`;
    root.style.overflow = "hidden";
    body.style.overflow = "hidden";
    restore = () => {
      root.style.overflow = overflow;
      body.style.overflow = bodyOverflow;
      root.style.paddingRight = padding;
    };
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--locks === 0) {
      restore?.();
      restore = undefined;
    }
  };
}
