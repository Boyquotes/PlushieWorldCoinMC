import type { CmcCoinInfo } from '../coinmarketcap/coinmarketcap.types.js';

/** One of a coin's pages, as the game receives it. */
export interface Link {
  label: string;
  url: string;
}

type UrlKind = keyof CmcCoinInfo['urls'];

/** The kinds of pages shown, in this order; each coin has those CoinMarketCap knows. */
const KINDS: readonly { kind: UrlKind; label: string }[] = [
  { kind: 'website', label: 'Website' },
  { kind: 'twitter', label: 'X' },
  { kind: 'chat', label: 'Chat' },
  { kind: 'reddit', label: 'Reddit' },
  { kind: 'source_code', label: 'GitHub' },
  { kind: 'technical_doc', label: 'Whitepaper' },
  { kind: 'explorer', label: 'Explorer' },
];

/** Chats are named after their service, read in their address: discord.gg/x, but also solana.com/discord. */
const CHAT_SERVICES: readonly { pattern: RegExp; label: string }[] = [
  { pattern: /\bdiscord\b/i, label: 'Discord' },
  { pattern: /^https?:\/\/t\.me\//i, label: 'Telegram' },
];

/** The first page of each kind (every chat service has its own), and CoinMarketCap's own page. */
export function toLinks({ slug, urls }: CmcCoinInfo): Link[] {
  const links: Link[] = [];
  for (const { kind, label } of KINDS) {
    for (const url of (urls[kind] ?? []).filter(isWebAddress)) {
      const service = kind === 'chat' && CHAT_SERVICES.find(({ pattern }) => pattern.test(url));
      const name = service ? service.label : label;
      if (!links.some((link) => link.label === name)) links.push({ label: name, url });
    }
  }
  links.push({ label: 'CoinMarketCap', url: `https://coinmarketcap.com/currencies/${slug}/` });
  return links;
}

function isWebAddress(url: string): boolean {
  return URL.canParse(url) && ['http:', 'https:'].includes(new URL(url).protocol);
}
