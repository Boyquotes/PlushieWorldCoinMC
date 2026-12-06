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
| `GET /indicators` | The market's figures and their last 30 days: TOTAL, TOTAL2, TOTAL3, BTC dominance, CMC20, Altcoin Season, Fear and Greed, open interest, ETH dominance, volume, stablecoins, DeFi, altcoins, derivatives, and how many coins and exchanges there are |
| `GET /indicators/cmc20` | The coins of the CoinMarketCap 20 index, and the part of each |
| `GET /liquidations` | What was liquidated over 1, 4, and 24 hours, in all, on CEXs, and on DEXs, renewed each half hour |
| `GET /cex-dex` | What is traded on CEXs and on DEXs: in all, and the 8 most traded coins |
| `GET /categories` | 12 categories (`src/categories/categories.ts`) and their 10 best ranked coins |
| `GET /trending` | The 10 coins most searched for on CoinMarketCap over 24 hours (Startup and above) |
| `GET /gainers-losers` | The 10 coins that rose the most over 24 hours, and the 10 that fell the most, among the 500 best ranked (Startup and above) |
| `GET /candles` | Bitcoin's last 48 hourly candles, and its price of now (Startup and above) |
| `GET /dex` | The 10 DEX tokens trending, and the 10 that rose the most over 24 hours (Startup and above) |
| `GET /status`     | The plan in use, what is left of it, when its credits start again, and whether searching stopped (`inReserve`) |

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

## The liquidations, CEX and DEX, and the categories

- CoinMarketCap does not say which exchanges that liquidate are DEXs: `src/liquidations/dexes.ts` does. One that is not
  there counts as a CEX: add its id if it is a DEX.
- CEX and DEX volumes, and the categories' coins, come from the 250 coins ranked best. The volumes leave stablecoins out: they
  are the other side of most trades, which would count twice.

With the basic plan's times, without a pause, they cost up to 1,488 credits a month (liquidations), 744 (the 250 coins), and
62 to 186 (categories). With all the rest, that is about 16,100 a month, without the charts, more than the 15,000 of the basic
plan: if somebody plays day and night, put `prices=7m` in `CMC_BASIC_REFRESH`.

## The lists of the plans above basic

- Gainers and losers: CoinMarketCap's own list goes down to coins with $50,000 of volume, whose moves are those of a few
  trades. Only the 500 best ranked are kept, from the 250 that rose the most and the 250 that fell the most (two credits).
- DEX lists: anyone can make a DEX token and name it as they like, so the lists are full of copies of known tokens. Only
  tokens with $500,000 of liquidity, a $5 million market cap, a passed audit, social pages, and a week of age are asked for;
  a token is shown once (on its first chain), and a rise above 1,000 % in a day is left out (two credits).
- Candles: the closed ones come from CoinMarketCap (one credit); the one still open is made here, from the last close to the
  price of now.

## Prices by WebSocket

The boxes of `CMC_<PLAN>_STREAMED_COINS` get their price from CoinMarketCap's WebSocket (Startup and above): about every 5
seconds instead of every 15, for 0.025 credit a message. It is open only while somebody asks for prices, and closes 2 minutes
after the last one; the REST price is used meanwhile, and whenever it is newer.

What it costs, measured on 2026-12-04: about 16 messages a minute a coin (28 for some), so 0.4 to 0.7 credit a minute. The
REST price costs one credit for all the boxes together (up to 250 coins), 4 a minute every 15 seconds. Streaming the 10 boxes
would cost 4.65 a minute, more than REST: the WebSocket only pays for the coins that should be fresher than REST can make them
for the same price. BTC and ETH by WebSocket cost 0.8 a minute (about 35,700 credits a month without a pause); REST every 10
seconds instead of 15, for the same two, would cost 2 more a minute.

## Change plan

In `.env`, put the new key in `CMC_API_KEY`, set `CMC_PLAN` to `basic`, `startup`, or `pro`, and restart. Each plan has
these variables, `<PLAN>` being its name:

| Variable                           | Meaning                                             |
| ---------------------------------- | --------------------------------------------------- |
| `CMC_<PLAN>_REQUESTS_PER_MINUTE`   | The plan's limit                                    |
| `CMC_<PLAN>_CREDITS_PER_MONTH`     | The plan's limit                                    |
| `CMC_<PLAN>_REFRESH` | How old each figure may get before it is asked for again, as `name=time`: below (optional) |
| `CMC_<PLAN>_STREAMED_COINS` | The boxes whose price comes by WebSocket: symbols separated by commas, or `ALL` (optional) |
| `CMC_<PLAN>_SEARCHED_COINS_PER_DAY` | How many coins other than the boxes' players may bring in a day (about two credits each) |
| `CMC_<PLAN>_CHART_COINS` | The boxes that have a chart: symbols separated by commas, or `ALL` |
| `CMC_<PLAN>_CHART_DAYS` | How far back the charts may go: the plan's limit |

`CMC_<PLAN>_REFRESH` takes times such as `15s`, `5m`, or `1h`, separated by commas: `prices=15s, liquidations=2m`. A name
left out keeps the basic plan's time; the four lists of the plans above basic are only there with a time.

| Name | Basic plan's time | Startup in `.env.example` | CoinMarketCap renews it every | Credits each time |
| ---- | ----------------- | ------------------------- | ----------------------------- | ----------------- |
| `prices` | 5 min | 15 s | 15 to 25 s | 1 (up to 250 coins) |
| `market` | 30 min | 5 min | 5 min | 1 |
| `fear-greed` | 1 h | 15 min | 15 min | 1 |
| `cmc20` | 1 h | 5 min | 5 min | 1 |
| `altcoin-season` | 1 h | 15 min | 15 min | 1 |
| `open-interest` | 1 h | 5 min | 1 min | 1 |
| `history` (the indicators' 30 days) | 12 h | 1 h | 5 to 15 min | 6 |
| `liquidations` | 30 min | 2 min | 1 min | 1 |
| `listings` (CEX, DEX, categories' coins) | 1 h | 5 min | 15 s | 1 |
| `categories` | 12 h | 15 min | 5 to 15 min | 1 to 3 |
| `chart-24h`, `chart-7d`, `chart-30d`, `chart-1y`, `chart-all` | 30 min, 3 h, 6 h, 24 h, 24 h | 15 min, 1 h, then the same | 5 min | 1, 2, 2, 4, 8 a coin |
| `trending` | none | 10 min | 10 min | 1 |
| `gainers-losers` | none | 10 min | 1 min | 2 |
| `candles` | none | 5 min | at each hour | 1 |
| `dex` | none | 10 min | as trades come | 2 |

With Startup's times and BTC and ETH streamed, a month of play without a pause costs about 405,000 of its 450,000 credits,
if all 10 charts are looked at all the time and 500 coins are searched for each day: `CMC_STARTUP_SEARCHED_COINS_PER_DAY` at
2,000 could add up to 93,000 more.

When only a tenth of the month's credits is left (by what this API spent, and other programs with the same key, as
`/v1/key/info` says each hour), searching stops: `/coins` finds only the boxes' coins, any other is refused (429), and
`/status` says `inReserve`. The boxes, the panels, and the coins already searched for that day go on. The API never goes
past the plan's limits.

Another plan (`growth`, for example) only needs its variables. The API never goes past the limits. Once an hour it
reads the key's real usage (free), so what other programs spend with the same key counts too, and it warns if the key's
limits are not those of the plan chosen.

## Add a coin

Add its CoinMarketCap id to `src/coins/coins.ts`. All the coins come in the same request (one credit up to 100). Prices are renewed as
the plan says, links and logos once a day.
