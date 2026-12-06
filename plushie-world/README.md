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

To let other devices on your network join: `../open-lan.sh`. The game's server asks plushie-api for them (at
`API_URL`, http://127.0.0.1:3090 unless set).

| Control                          | Action         |
| -------------------------------- | -------------- |
| WASD (ZQSD on AZERTY), or arrows | Move           |
| Shift                            | Run            |
| Space                            | Jump; again in the air: double jump |
| Mouse                            | Look           |
| Wheel                            | Zoom           |
| Click                            | Open the link under the circle (or under the freed mouse) |
| Enter                            | At the kiosk, at one end of the circle: find a crypto |
| Esc                              | Pause menu: day or night, sound, picture, controls |
| C                                | Copy room code |
| M                                | Sound on or off |
| F                                | Flashlight on or off (at night) |
| P                                | Full screen |

Take the coins (21, or from 1 to 100 as chosen in the menu by who starts the game): whoever has the most when none is left wins, and a new round starts 15 seconds later. A player who
leaves gives their coins back.

At the kiosk, type a crypto on its keyboard (clicked, or the real one): any of CoinMarketCap's (about 8,000), in
any script, and choose: its box comes into the circle, for all the players of the room. Its keyboard is AZERTY, or one of
30 others (`src/kiosk/layouts.ts`). The next one takes its place.

On a phone or a tablet, the left stick moves (pushed to its edge: runs), the right one looks around, ▲ jumps, one finger
looks around too, two zoom, and a tap opens links and the kiosk. `../start.sh --lan` lets them play.

Debug, ticked at first in the menu, shows the frames per second, alone or in a room (each player chooses for themselves). It also puts 2 coins
in the menu, which can still be changed, and adds the CoinMarketCap credits left this month, when they start again, and a Fly button (G): Space goes up, E down, and Shift is faster.

The sky follows the whole crypto market's change over 24 hours, as CoinMarketCap gives it: below 0 %, gray with gray
clouds; from 0 to 1.5 %, blue with white clouds; above 1.5 %, a clear sky and its sun. To see one of them, add
`?weather=gray`, `cloudy`, or `sunny` to the page's address.

The ground follows the Fear and Greed index: red for fear, yellow in between, green for greed. A panel on the left of the
start says all this, with the figures of now.

All the game's texts are in the browser's language, or another chosen in the first menu, in the pause menu, or on that panel,
kept for the next time; `?lang=ja` in the page's address shows one. A browser may ask for pages in English without anyone
having chosen it: if its own menus are in another language, that one is shown. There are 45 languages (Chinese with both its
characters). By Unicode CLDR's figures, they are spoken by 81 % of the people on Earth (an estimate that takes into account
those who speak several) to 91 % (if nobody spoke two). To add a text: a line in `src/i18n/Messages.ts`, then one in each of
`src/i18n/messages/`.

Three panels on the right after the gate show figures of the whole market and their last 30 days: TOTAL, TOTAL2, TOTAL3; BTC
dominance, Altcoin Season, the CoinMarketCap 20 index; Fear and Greed, and open interest. Across from them, on the left: what
was liquidated over 1, 4, and 24 hours, in all, on CEXs, and on DEXs; ETH dominance, the total volume, and how many cryptos,
exchanges, and DEX tokens there are; stablecoins, DeFi, altcoins, and derivatives; the weights of the CoinMarketCap 20 index;
and the part of CEXs and DEXs in what is traded. plushie-api's README says where they come from.

Beyond the circle, a panel has categories (AI, memes, DeFi, and others): pressing one shows its 10 best ranked cryptos, only
to the player who pressed it. Their names are CoinMarketCap's, in English.

Four panels need a CoinMarketCap plan above basic (Startup or more); with the basic plan, they say there is nothing to show.
Beside the BTC box, on the side of its rank: Bitcoin's candles, hour by hour over two days, with the one still open following
the price. At the far end of the world, along the hedge: the 10 cryptos most searched for on CoinMarketCap; the 10 that rose
the most over 24 hours and the 10 that fell the most; and two DEX lists, the tokens trending and those that rose the most.

The LINK and HYPE boxes face each other across the way at the back: their charts are side by side above it, higher than the
others, so that neither stands in the other.

When only a tenth of the month's CoinMarketCap credits is left, the kiosk finds only the boxes' cryptos, and says why, until
the credits start again.

The prices of the boxes are asked for every 5 seconds: those plushie-api streams (BTC and ETH with Startup) change that often,
the others every 15 seconds.

The name chosen in the menu and the sound turned off are kept in the browser for the next time.

To play together, one player creates a room and gives its code to the others: the C key copies it, or
Esc then the button at the top of the screen. The others paste it in the menu.

## VR

Headsets only let secure pages (https) into VR: `../start.sh --lan`, then open the https address it says in the headset's
browser (it warns about the certificate, made by this computer: go on). Start a game, then press Play in VR.

| Controller           | Action                                    |
| -------------------- | ----------------------------------------- |
| Left stick           | Move where you look (to its edge: run)    |
| Right stick          | Turn                                      |
| A                    | Jump, twice: higher                       |
| Trigger              | Press what the laser is on: links, kiosk  |
| Right stick, pressed | From behind, or through the plushie's eyes |
| X (debug)            | Fly: A goes up, B down                    |
| Y                    | Menu: day or night, sound, picture, view, controls |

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
| `src/i18n/`        | The languages, one file each                                    |
| `src/physics/`     | The Rapier physics world                                       |
| `src/network/`     | The room's connection, and the poses players send              |
| `src/hunt/`        | The coins, the winner, and the confetti                        |
| `src/kiosk/`       | The desk where a copy of a box is asked for                    |
| `src/vr/`          | The game in a headset                                          |
| `src/audio/`       | The sounds, all made by the code                               |
| `src/input/`       | Keyboard and mouse                                             |
| `src/ui/`          | The menu, and the text over the game                           |
| `shared/`          | What the game and the server both need to know                 |
| `server/`          | The multiplayer relay, and the production server               |

To add a block, a tree, or a price box, add a line to `src/world/layout.ts`: it is drawn and made solid. The first
coins are there too; `coinPlaces.ts` finds places for more. Their usual number is in `shared/CoinRound.ts`.

Based on notstrike-multiplayer by iErcan (MIT), without its weapons.
