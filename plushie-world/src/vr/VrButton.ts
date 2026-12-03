import { fill } from '../i18n/fill.ts';
import { language } from '../i18n/language.ts';
import { byId } from '../ui/dom.ts';
import { bindHudButton, labelHudButton } from '../ui/hudButton.ts';

const VR_KEY = 'v';

/** Enters VR; only there when the browser has a headset. */
export class VrButton {
  constructor(isSupported: Promise<boolean>, onPress: () => void) {
    const button = byId<HTMLButtonElement>('hud-vr');
    const found = byId('menu-vr');
    language.follow(({ messages }) => {
      labelHudButton(button, messages.playVr, '(V)');
      found.textContent = fill(messages.vrFound, { button: messages.playVr });
    });
    bindHudButton(button, VR_KEY, onPress);
    void isSupported.then((supported) => {
      button.hidden = !supported;
      found.hidden = !supported;
    });
  }
}
