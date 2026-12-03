/** What each key, gesture, or button does: shown in the pause menu. */
export interface ControlGroup {
  title: string;
  controls: readonly (readonly [input: string, action: string])[];
}

export const VR_CONTROLS: readonly (readonly [input: string, action: string])[] = [
  ['Left stick', 'Move where you look; to its edge: run'],
  ['Right stick', 'Turn'],
  ['A', 'Jump; again in the air: double jump'],
  ['Trigger', 'Press what the laser is on'],
  ['Right stick, pressed', 'From behind, or through its eyes'],
  ['Left stick, pressed', 'Day or night'],
  ['Y', 'This menu'],
  ['X', 'Debug: fly (A: up, B: down)'],
];

export const CONTROL_GROUPS: readonly ControlGroup[] = [
  {
    title: 'Keyboard and mouse',
    controls: [
      ['W A S D (Z Q S D), arrows', 'Move'],
      ['Shift', 'Run'],
      ['Space', 'Jump; again in the air: double jump'],
      ['Mouse', 'Look'],
      ['Wheel', 'Zoom'],
      ['Click', 'Open a link, or the kiosk'],
      ['Enter', 'Near the kiosk: find a crypto'],
      ['C', 'Copy the room code'],
      ['M', 'Sound on or off'],
      ['P', 'Full screen'],
      ['V', 'Play in VR (with a headset)'],
      ['F', 'Debug: fly (Space: up, E: down)'],
      ['Esc', 'This menu'],
    ],
  },
  {
    title: 'Touch screen',
    controls: [
      ['Left stick', 'Move; pushed to its edge: run'],
      ['Right stick', 'Look'],
      ['▲', 'Jump; again in the air: double jump'],
      ['One finger', 'Look'],
      ['Two fingers', 'Zoom'],
      ['Tap', 'Open a link, or the kiosk'],
      ['▲ and ▼', 'Debug, flying: up and down'],
      ['⛶', 'Full screen'],
      ['☰', 'This menu'],
    ],
  },
  {
    title: 'VR controllers',
    controls: VR_CONTROLS,
  },
];
