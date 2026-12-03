import { loadPreference, savePreference } from '../preferences.ts';
import { LANGUAGES, type Language } from './languages.ts';
import type { Messages } from './Messages.ts';

/** Those named another way, or so close that their readers can read ours. */
const ALIASES: Readonly<Record<string, string>> = { tl: 'fil', in: 'id', ms: 'id', yue: 'zh', prs: 'fa' };

/** The player's language: the one they chose before, or else their browser's. */
class LanguageChoice {
  private chosen: Language | null = null;
  private readonly listeners = new Set<(language: Language) => void>();

  get current(): Language {
    return (this.chosen ??= startLanguage());
  }

  get messages(): Messages {
    return this.current.messages;
  }

  /** For the browser's own numbers and dates: as in English if it does not know this language, not as on this computer. */
  get locales(): string[] {
    return [this.current.code, 'en'];
  }

  /** `listener` is called now, then at each change until `signal` says to stop. */
  follow(listener: (language: Language) => void, signal?: AbortSignal) {
    if (signal?.aborted) return;
    this.listeners.add(listener);
    signal?.addEventListener('abort', () => this.listeners.delete(listener));
    listener(this.current);
  }

  choose(language: Language) {
    this.chosen = language;
    savePreference('language', language.code);
    for (const listener of this.listeners) listener(language);
  }
}

export const language = new LanguageChoice();

/** `?lang=fr` (or another) in the page's address goes first, to see it. */
function startLanguage(): Language {
  const asked = new URLSearchParams(globalThis.location?.search).get('lang');
  const ofBrowser = browserLanguages(globalThis.navigator?.languages ?? [], Intl.DateTimeFormat().resolvedOptions().locale);
  return pickLanguage([asked ?? '', loadPreference('language'), ...ofBrowser]);
}

/**
 * The language asked for web pages, and the one of the browser's own menus, then the others asked for.
 * English goes after the other of the two: browsers often ask for it first without anyone having chosen it.
 */
export function browserLanguages(forPages: readonly string[], ofMenus: string): string[] {
  const [first = ofMenus, ...others] = forPages;
  const isEnglish = (tag: string) => codeOf(tag) === 'en';
  const main = isEnglish(first) && !isEnglish(ofMenus) ? [ofMenus, first] : [first, ofMenus];
  return [...main, ...others];
}

/** The first of these languages (BCP 47) that the game speaks; its first one if it speaks none. */
export function pickLanguage(wanted: readonly string[]): Language {
  for (const tag of wanted) {
    const code = codeOf(tag);
    const found = LANGUAGES.find((language) => language.code === code);
    if (found) return found;
  }
  return LANGUAGES[0];
}

/** The language alone; for Chinese, with its characters: those of the region, if not said. */
function codeOf(tag: string): string | null {
  try {
    const locale = new Intl.Locale(tag);
    const { language } = locale;
    const code = ALIASES[language] ?? language;
    if (code !== 'zh') return code;
    return locale.maximize().script === 'Hant' ? 'zh-Hant' : 'zh-Hans';
  } catch {
    // Not a language.
    return null;
  }
}
