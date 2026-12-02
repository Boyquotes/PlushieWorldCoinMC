/** The page's element with this id, which must exist (index.html). */
export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`No #${id} in the page.`);
  return element as T;
}
