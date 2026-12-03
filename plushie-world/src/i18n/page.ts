import { language } from './language.ts';
import { LANGUAGES } from './languages.ts';
import type { Messages } from './Messages.ts';

/** The texts of index.html: its elements say which message they show, as their text, their placeholder, or their spoken name. */
export function translatePage() {
  const { documentElement } = document;
  const each = (attribute: string, show: (element: HTMLElement, text: string) => void, messages: Messages) => {
    for (const element of document.querySelectorAll<HTMLElement>(`[${attribute}]`)) {
      show(element, messages[element.getAttribute(attribute) as keyof Messages]);
    }
  };
  language.follow(({ code, messages, rightToLeft }) => {
    documentElement.lang = code;
    documentElement.dir = rightToLeft ? 'rtl' : 'ltr';
    each('data-text', (element, text) => (element.textContent = text), messages);
    each('data-placeholder', (element, text) => element.setAttribute('placeholder', text), messages);
    each('data-label', (element, text) => element.setAttribute('aria-label', text), messages);
  });
}

/** An element made by the code: its text, now and in the languages chosen later. */
export function say(element: HTMLElement, textIn: (messages: Messages) => string) {
  language.follow(({ messages }) => (element.textContent = textIn(messages)));
}

/** A list to choose the language from. */
export function fillLanguageSelect(select: HTMLSelectElement) {
  select.append(...LANGUAGES.map(({ code, name }) => new Option(`🌐 ${name}`, code)));
  language.follow(({ code }) => (select.value = code));
  select.addEventListener('change', () => {
    const chosen = LANGUAGES.find(({ code }) => code === select.value);
    if (chosen) language.choose(chosen);
    // The game's keys must not choose another.
    select.blur();
  });
}
