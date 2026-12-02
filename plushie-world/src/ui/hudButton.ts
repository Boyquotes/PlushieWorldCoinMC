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
