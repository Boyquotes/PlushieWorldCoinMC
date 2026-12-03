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
| `GET /prices/BTC` (or `ETH`, `SOL`, `BNB`, `XRP`, `DOGE`, `ADA`, `TRX`, `LINK`, `HYPE`) | The price, its 24 h change, the coin's rank, and when it was read |
| `GET /links/BTC` (or `ETH`, `SOL`, `BNB`, `XRP`, `DOGE`, `ADA`, `TRX`, `LINK`, `HYPE`) | The coin's pages: website, X, Discord, and others, those CoinMarketCap knows |
| `GET /logos/BTC` (or `ETH`, `SOL`, `BNB`, `XRP`, `DOGE`, `ADA`, `TRX`, `LINK`, `HYPE`) | The coin's logo (PNG, 200 × 200), kept here a day |
| `GET /coins?search=bit` | The coins found among all of CoinMarketCap's (in any script), or the best ranked without a text |
| `GET /charts` | The coins and the periods that have a chart with the plan in use |
| `GET /charts/1/24h` (or `7d`, `30d`, `1y`, `all`) | A coin's prices over a period; the last one is the price of now |
| `GET /fear-and-greed` | CoinMarketCap's Fear and Greed index, renewed each hour |
| `GET /market` | How the whole crypto market's value changed over 24 h, renewed each half hour |
| `GET /indicators` | The market's figures and their last 30 days: TOTAL, TOTAL2, TOTAL3, BTC dominance, CMC20, Altcoin Season, Fear and Greed, open interest |
| `GET /status`     | The plan in use, what is left of it, and when its credits start again |

Any coin of the list is also known by its CoinMarketCap id: `/prices/24478`. Searching is free: the list is read once a day.

## The indicators

They all come from CoinMarketCap's endpoints; an indicator that is not available is left out of the answer.

- TOTAL2 (all but Bitcoin) and TOTAL3 (all but Bitcoin and Ethereum) have no endpoint: they are the total market cap
  without the part of Bitcoin, or of both, from the dominances.
- Open interest is the sum over the 10 derivatives exchanges CoinMarketCap ranks best: CoinMarketCap has no total, and the sum over
  all its exchanges counts figures some of them cannot have. It has no history, so no curve.
- Not there, as CoinMarketCap's API does not have them: ETF net flows, Volmex's volatility (BTC and ETH), the gas price.

The figures of now cost 3 credits an hour at most (TOTAL and BTC dominance are those of `/market`, Fear and Greed that of
`/fear-and-greed`), and the last 30 days 6 credits every 12 hours: about 2,600 a month without a pause.

## Change plan

In `.env`, put the new key in `CMC_API_KEY`, set `CMC_PLAN` to `basic`, `startup`, or `pro`, and restart. Each plan has
six variables, `<PLAN>` being its name:

| Variable                           | Meaning                                             |
| ---------------------------------- | --------------------------------------------------- |
| `CMC_<PLAN>_REQUESTS_PER_MINUTE`   | The plan's limit                                    |
| `CMC_<PLAN>_CREDITS_PER_MONTH`     | The plan's limit                                    |
| `CMC_<PLAN>_PRICE_REFRESH_SECONDS` | How old a price may get before it is asked for again |
| `CMC_<PLAN>_SEARCHED_COINS_PER_DAY` | How many coins other than the boxes' players may bring in a day (about two credits each) |
| `CMC_<PLAN>_CHART_COINS` | The boxes that have a chart: symbols separated by commas, or `ALL` |
| `CMC_<PLAN>_CHART_DAYS` | How far back the charts may go: the plan's limit |

Another plan (`growth`, for example) only needs its six variables. The API never goes past the limits. Once an hour it
reads the key's real usage (free), so what other programs spend with the same key counts too, and it warns if the key's
limits are not those of the plan chosen.

## Add a coin

Add its CoinMarketCap id to `src/coins/coins.ts`. All the coins come in the same request (one credit up to 100). Prices are renewed as
the plan says, links and logos once a day.
