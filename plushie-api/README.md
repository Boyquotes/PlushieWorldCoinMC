# Plushie API

Crypto prices for Plushie World. It asks only CoinMarketCap's official API, and keeps the answer in memory: one request
serves all the players, and nothing is asked while nobody plays.

## Start

Needs Node 22.18 or newer.

```sh
npm install
cp .env.example .env # then put your CoinMarketCap key in it
npm run dev          # http://127.0.0.1:3090
```

`npm test` runs the tests (they never call CoinMarketCap). `npm run build` then `npm start` runs it without the watcher.

## Addresses

| Address           | Answer                                       |
| ----------------- | -------------------------------------------- |
| `GET /prices/BTC` (or `ETH`, `SOL`, `BNB`, `XRP`, `DOGE`, `ADA`, `TRX`, `LINK`) | The price, its 24 h change, the coin's rank, and when it was read |
| `GET /links/BTC` (or `ETH`, `SOL`, `BNB`, `XRP`, `DOGE`, `ADA`, `TRX`, `LINK`) | The coin's pages: website, X, Discord, and others, those CoinMarketCap knows |
| `GET /logos/BTC` (or `ETH`, `SOL`, `BNB`, `XRP`, `DOGE`, `ADA`, `TRX`, `LINK`) | The coin's logo (PNG, 200 × 200), kept here a day |
| `GET /status`     | The plan in use, and what is left of it      |

## Change plan

In `.env`, put the new key in `CMC_API_KEY`, set `CMC_PLAN` to `basic`, `startup`, or `pro`, and restart. Each plan has
three variables, `<PLAN>` being its name:

| Variable                           | Meaning                                             |
| ---------------------------------- | --------------------------------------------------- |
| `CMC_<PLAN>_REQUESTS_PER_MINUTE`   | The plan's limit                                    |
| `CMC_<PLAN>_CREDITS_PER_MONTH`     | The plan's limit                                    |
| `CMC_<PLAN>_PRICE_REFRESH_SECONDS` | How old a price may get before it is asked for again |

Another plan (`growth`, for example) only needs its three variables. The API never goes past the limits. Once an hour it
reads the key's real usage (free), so what other programs spend with the same key counts too, and it warns if the key's
limits are not those of the plan chosen.

## Add a coin

Add its CoinMarketCap id to `src/coins/coins.ts`. All the coins come in the same request (one credit up to 100). Prices are renewed as
the plan says, links and logos once a day.
