import type { Messages } from '../i18n/Messages.ts';

type Control = readonly [input: string, action: string];

/** What each key, gesture, or button does: shown in the menus. */
export interface ControlGroup {
  title: string;
  controls: readonly Control[];
}

export function vrControls(m: Messages): Control[] {
  return [
    [`${m.stick} L`, `${m.move} / ${m.run}`],
    [`${m.stick} R`, m.turn],
    ['A', m.jump],
    [m.trigger, m.openLink],
    [`${m.stick} R, ${m.pressed}`, `${m.seeBehind} / ${m.seeEyes}`],
    [`${m.stick} L, ${m.pressed}`, `${m.toDay} / ${m.toNight}`],
    ['Y', m.menu],
    ['X', `Debug: ${m.fly} (A ▲, B ▼)`],
  ];
}

export function keyboardControls(m: Messages): Control[] {
  return [
    [`W A S D (Z Q S D), ${m.arrows}`, m.move],
    ['Shift', m.run],
    [m.space, m.jump],
    [m.mouse, m.look],
    [m.wheel, m.zoom],
    [m.click, m.openLink],
    ['Enter', m.findCrypto],
    ['C', m.copyCode],
    ['M', `${m.soundOn} / ${m.soundOff}`],
    ['F', m.flashlight],
    ['P', m.fullScreen],
    ['V', m.playVr],
    ['G', `Debug: ${m.fly} (${m.space} ▲, E ▼)`],
    ['Esc', m.menu],
  ];
}

export function touchControls(m: Messages): Control[] {
  return [
    [`${m.stick} L`, `${m.move} / ${m.run}`],
    [`${m.stick} R`, m.look],
    ['▲', m.jump],
    [m.oneFinger, m.look],
    [m.twoFingers, m.zoom],
    [m.tap, m.openLink],
    ['▲ ▼', `Debug: ${m.fly}`],
    ['🔦', m.flashlight],
    ['⛶', m.fullScreen],
    ['☰', m.menu],
  ];
}

export function controlGroups(m: Messages): [keyboard: ControlGroup, touch: ControlGroup, vr: ControlGroup] {
  return [
    { title: m.keyboardMouse, controls: keyboardControls(m) },
    { title: m.touchScreen, controls: touchControls(m) },
    { title: m.vrControllers, controls: vrControls(m) },
  ];
}
