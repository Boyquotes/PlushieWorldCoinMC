/** What the player chose in the menu. */
export interface GameOptions {
  /** Empty if they chose none. */
  name: string;
  /** In someone else's room, its creator's number counts. */
  coinCount: number;
  /** Shows the frames per second, and the button to fly. */
  debug: boolean;
}
