/** A phone, a tablet, or anything else used with fingers first. */
export const IS_TOUCH = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;
