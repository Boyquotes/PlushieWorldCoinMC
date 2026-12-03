/**
 * CoinMarketCap's ids of the decentralized exchanges of derivatives. It does not say which are, with the liquidations:
 * these are those of /v5/cryptocurrency/derivatives/market-pairs/list/latest with center_type=dex (read on 2026-12-03).
 */
export const DEX_IDS: ReadonlySet<number> = new Set([
  1452, // Aster
  8112, // Hyperliquid
  8573, // Paradex
  8790, // dYdX v4
  9365, // AlphaX
  10520, // ApeX Omni
  10885, // Orderly
  11563, // Aevo
  12682, // ADEN
  12803, // DeriW
  32465, // Antarctic
  32520, // EdgeX
  32521, // Lighter
  32522, // Grvt
  32600, // Pacifica
  32625, // Extended
  32630, // SunX
  32662, // Ondo Perps
  32674, // EVEDEX
  33485, // Fillx
  33701, // MemeMax
  33925, // TxFlow
  34039, // Variational
  34249, // Arcus
  34373, // Bullbit
]);
