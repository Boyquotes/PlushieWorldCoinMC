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

Then open http://localhost:5180. `./start.sh --lan` lets the phones and tablets of the same network play too: it says which
address to open there. `./start.sh --https` does too, and lets VR headsets in (see plushie-world's README). Ctrl+C stops the game and the API. Each folder's README says how to start it alone.
