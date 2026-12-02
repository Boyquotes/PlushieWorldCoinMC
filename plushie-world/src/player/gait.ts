export const GAITS = ['idle', 'walk', 'run'] as const;

/** How a plushie is moving: each one has its animation. */
export type Gait = (typeof GAITS)[number];
