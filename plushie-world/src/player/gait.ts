export const GAITS = ['idle', 'walk', 'run', 'air'] as const;

/** How a plushie is moving. */
export type Gait = (typeof GAITS)[number];
