# Plushie World

A small world to walk around in as a plushie, seen from behind, alone or with friends (up to 8 in a room).

## Play

Needs Node 22.18 or newer.

```sh
npm install
npm run dev          # http://localhost:5180
```

The prices and links on the boxes come from `../plushie-api`: start it too (see its README). Without it, the game works and
the boxes say they have none.

To let other devices on your network join: `npm run dev -- --host`.
For the price there too, set `HOST=0.0.0.0` in plushie-api's `.env` and add the game's address to its `CORS_ORIGINS`.

| Control                          | Action         |
| -------------------------------- | -------------- |
| WASD (ZQSD on AZERTY), or arrows | Move           |
| Shift                            | Run            |
| Space                            | Jump           |
| Mouse                            | Look           |
| Wheel                            | Zoom           |
| Click                            | Open the link under the circle (or under the freed mouse) |
| Esc                              | Free the mouse |
| C                                | Copy room code |

To play together, one player creates a room and gives its code to the others: the C key copies it, or
Esc then the button at the top of the screen. The others paste it in the menu.

## Other commands

```sh
npm test             # player physics and multiplayer
npm run build        # type check, then build into dist/
npm start            # serve dist/ and multiplayer at http://127.0.0.1:8090 (PORT and HOST change it)
```

## Code

| Where              | What                                                           |
| ------------------ | -------------------------------------------------------------- |
| `src/Game.ts`      | Puts everything together; the frame loop                       |
| `src/player/`      | The plushie, how it moves, the camera, the other players       |
| `src/world/`       | `layout.ts` says what stands where; `World.ts` builds it       |
| `src/market/`      | The prices and links, read from plushie-api                    |
| `src/physics/`     | The Rapier physics world                                       |
| `src/network/`     | The room's connection, and the poses players send              |
| `src/input/`       | Keyboard and mouse                                             |
| `src/ui/`          | The menu, and the text over the game                           |
| `shared/`          | What the game and the server both need to know                 |
| `server/`          | The multiplayer relay, and the production server               |

To add a block, a tree, or a price box, add a line to `src/world/layout.ts`: it is drawn and made solid.

Based on notstrike-multiplayer by iErcan (MIT), without its weapons.
