import { byId } from '../ui/dom.ts';
import { bindHudButton, labelHudButton } from '../ui/hudButton.ts';

const VR_KEY = 'v';

/** Enters VR; only there when the browser has a headset. */
export class VrButton {
  constructor(isSupported: Promise<boolean>, onPress: () => void) {
    const button = byId<HTMLButtonElement>('hud-vr');
    labelHudButton(button, 'Play in VR', '(V)');
    bindHudButton(button, VR_KEY, onPress);
    void isSupported.then((supported) => {
      button.hidden = !supported;
      byId('menu-vr').hidden = !supported;
    });
  }
}
