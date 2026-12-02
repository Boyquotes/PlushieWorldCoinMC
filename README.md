# Plushie World

| Folder          | What                                                            |
| --------------- | --------------------------------------------------------------- |
| `plushie-world` | The game                                                        |
| `plushie-api`   | Crypto prices, ranks, links, and logos, from CoinMarketCap's official API (NestJS) |

## Start everything

```sh
cp plushie-api/.env.example plushie-api/.env # the first time: then put your CoinMarketCap key in it
./start.sh
```

Then open http://localhost:5180. `./start.sh --lan` lets the phones, tablets, and VR
headsets of the same network play too, and says which addresses to open there; `./open-lan.sh` does it for a game already
started. Ctrl+C stops the game and the API. Each folder's README says how to start it alone.
