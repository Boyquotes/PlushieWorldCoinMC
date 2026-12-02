/**
 * Keeps the text and buttons over the game on the part of the page that is seen, even if the browser zoomed in or made
 * the page wider than the screen (phones do it when they turn).
 */
export function fitToScreen(element: HTMLElement) {
  const viewport = window.visualViewport;
  if (!viewport) return;
  const fit = () => {
    const { offsetLeft, offsetTop, width, height } = viewport;
    Object.assign(element.style, {
      left: `${offsetLeft}px`,
      top: `${offsetTop}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
  };
  viewport.addEventListener('resize', fit);
  viewport.addEventListener('scroll', fit);
  fit();
}

/** Safari zooms the page with two fingers, whatever the page asks. */
export function preventPageZoom() {
  document.addEventListener('gesturestart', (event) => event.preventDefault());
}
