import { IS_TOUCH } from './touch.ts';

/** What a button of the game says: with its key, or on touch screens, which are often small, with its icon if it has one. */
export function labelHudButton(button: HTMLButtonElement, text: string, keys: string, icon = text) {
  button.textContent = IS_TOUCH ? icon : `${text} ${keys}`;
  button.setAttribute('aria-label', text);
}

/** Makes a button of the game work, and the key with this letter too (wherever the keyboard has it), while it is shown. */
export function bindHudButton(button: HTMLButtonElement, letter: string, onPress: () => void) {
  button.addEventListener('click', () => {
    // Space must jump again, not press the button.
    button.blur();
    onPress();
  });
  window.addEventListener('keydown', (event) => {
    const alone = !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey;
    // Hidden in the menu, where letters are for the player's name.
    if (alone && event.key.toLowerCase() === letter && button.checkVisibility()) onPress();
  });
}
