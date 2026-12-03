type Listener = (night: boolean) => void;

const listeners = new Set<Listener>();
let isNight = false;

/** Darkens the page's menus and labels at night (style.css), and what follows it. */
export function showNight(night: boolean) {
  if (night === isNight) return;
  isNight = night;
  document.body.classList.toggle('night', night);
  for (const listener of listeners) listener(night);
}

/** `listener` is called now, then at each change, until what is returned is called. */
export function followNight(listener: Listener): () => void {
  listeners.add(listener);
  listener(isNight);
  return () => listeners.delete(listener);
}
