# Plushie World

A small world to walk around in as a plushie, seen from behind, alone or with friends (up to 8 in a room).

## Play

Needs Node 22.18 or newer.

```sh
npm install
npm run dev          # http://localhost:5180
```

The prices, links, ranks, and logos of the boxes come from `../plushie-api`: start it too (see its README). Without it, the game works and
the boxes say they have none.

To let other devices on your network join: `npm run dev -- --host`.
For the price there too, set `HOST=0.0.0.0` in plushie-api's `.env` and add the game's address to its `CORS_ORIGINS`.

| Control                          | Action         |
| -------------------------------- | -------------- |
| WASD (ZQSD on AZERTY), or arrows | Move           |
| Shift                            | Run            |
| Space                            | Jump; again in the air: double jump |
| Mouse                            | Look           |
| Wheel                            | Zoom           |
| Click                            | Open the link under the circle (or under the freed mouse) |
| Enter                            | At the kiosk, at one end of the circle: find a crypto |
| Esc                              | Free the mouse |
| C                                | Copy room code |
| M                                | Sound on or off |

Take the coins (21, or from 1 to 100 as chosen in the menu by who starts the game): whoever has the most when none is left wins, and a new round starts 15 seconds later. A player who
leaves gives their coins back.

At the kiosk, type a crypto on its keyboard (clicked, or the real one): a copy of its box comes into the circle, for
all the players of the room. The next one takes its place.

On a phone or a tablet, a stick moves (pushed to its edge: runs), ▲ jumps, one finger looks around, two zoom, and a tap
opens links and the kiosk. `../start.sh --lan` lets them play.

Debug, ticked at first in the menu, shows the frames per second, alone or in a room (each player chooses for themselves). It also puts 2 coins
in the menu, which can still be changed, and adds a Fly button (F): Space goes up, E down, and Shift is faster.

The name chosen in the menu and the sound turned off are kept in the browser for the next time.

To play together, one player creates a room and gives its code to the others: the C key copies it, or
Esc then the button at the top of the screen. The others paste it in the menu.

## Other commands

```sh
npm test             # player physics, coin hunt, and multiplayer
npm run build        # type check, then build into dist/
npm start            # serve dist/ and multiplayer at http://127.0.0.1:8090 (PORT and HOST change it)
```

## Code

| Where              | What                                                           |
| ------------------ | -------------------------------------------------------------- |
| `src/Game.ts`      | Puts everything together; the frame loop                       |
| `src/player/`      | The plushie, how it moves, the camera, the other players       |
| `src/world/`       | `layout.ts` says what stands where; `World.ts` builds it       |
| `src/market/`      | The prices, ranks, links, and logos, read from plushie-api                    |
| `src/physics/`     | The Rapier physics world                                       |
| `src/network/`     | The room's connection, and the poses players send              |
| `src/hunt/`        | The coins, the winner, and the confetti                        |
| `src/kiosk/`       | The desk where a copy of a box is asked for                    |
| `src/audio/`       | The sounds, all made by the code                               |
| `src/input/`       | Keyboard and mouse                                             |
| `src/ui/`          | The menu, and the text over the game                           |
| `shared/`          | What the game and the server both need to know                 |
| `server/`          | The multiplayer relay, and the production server               |

To add a block, a tree, or a price box, add a line to `src/world/layout.ts`: it is drawn and made solid. The first
coins are there too; `coinPlaces.ts` finds places for more. Their usual number is in `shared/CoinRound.ts`.

Based on notstrike-multiplayer by iErcan (MIT), without its weapons.
