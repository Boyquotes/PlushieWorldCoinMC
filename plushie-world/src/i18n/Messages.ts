/** What is said to players in their language. Numbers come as `{value}`, already written the language's way. */
export interface Messages {
  // The panel at the start.
  title: string;
  sky: string;
  gray: string;
  cloudy: string;
  sunny: string;
  ground: string;
  red: string;
  yellow: string;
  green: string;
  horns: string;
  hornsHalo: string;
  hornsGreen: string;
  now: string;
  data: string;
  language: string;

  // The first screen.
  yourName: string;
  coins: string;
  playAlone: string;
  multiplayer: string;
  createRoom: string;
  roomCode: string;
  join: string;
  loading: string;
  loadFailed: string;
  vrFound: string;

  // Over the game.
  alone: string;
  connectionLost: string;
  room: string;
  coinCount: string;
  /** Beside the coins left: one word, as short as can be. */
  coinsLeft: string;
  copyCode: string;
  copied: string;
  copyFailed: string;
  lookHint: string;
  soundOn: string;
  soundOff: string;
  flashlight: string;
  fullScreen: string;
  leaveFullScreen: string;

  // Over the game: what one does, who wins, and what went wrong with a room.
  findCrypto: string;
  playVr: string;
  fly: string;
  credits: string;
  you: string;
  youWin: string;
  wins: string;
  tie: string;
  gone: string;
  serverDown: string;
  noRoom: string;
  roomFull: string;

  // The pause menu.
  pause: string;
  menu: string;
  toDay: string;
  toNight: string;
  leaveGame: string;
  resume: string;
  audio: string;
  video: string;
  controls: string;
  fullScreenHelp: string;
  reset: string;

  // Its settings.
  allSounds: string;
  steps: string;
  tune: string;
  sharpness: string;
  fieldOfView: string;
  viewDistance: string;
  lookSpeed: string;
  shadows: string;
  off: string;
  low: string;
  high: string;
  showFps: string;

  // The controls: what is pressed.
  keyboardMouse: string;
  touchScreen: string;
  vrControllers: string;
  arrows: string;
  space: string;
  mouse: string;
  wheel: string;
  click: string;
  stick: string;
  pressed: string;
  oneFinger: string;
  twoFingers: string;

  // The controls: what it does.
  tap: string;
  trigger: string;
  move: string;
  run: string;
  jump: string;
  look: string;
  zoom: string;
  turn: string;
  openLink: string;
  seeBehind: string;
  seeEyes: string;

  // In VR, and at the kiosk.
  centerView: string;
  leaveVr: string;
  back: string;
  pressHere: string;
  typeName: string;
  notFound: string;
  /** At the kiosk, once the month's last tenth of credits is reached. */
  searchPaused: string;
  close: string;
  removeBox: string;
  keyboard: string;
  erase: string;

  // The Fear and Greed index, and the panels.
  fearGreed: string;
  extremeFear: string;
  fear: string;
  neutral: string;
  greed: string;
  extremeGreed: string;
  noData: string;
  curves: string;

  // The panels with figures of the market.
  marketCap: string;
  allCryptos: string;
  without: string;
  btcDominance: string;
  btcPart: string;
  altSeason: string;
  btcSeason: string;
  betweenSeasons: string;
  openInterest: string;
  topExchanges: string;

  // The other panels of the market.
  ethDominance: string;
  liquidations: string;
  longs: string;
  shorts: string;
  total: string;
  volume: string;
  totalVolume: string;
  stablecoins: string;
  altcoins: string;
  derivatives: string;
  cryptos: string;
  exchanges: string;
  dexTokens: string;
  cmc20Weights: string;
  categories: string;
  chooseCategory: string;

  // The panels at the far end.
  trending: string;
  gainers: string;
  losers: string;
  mostVisited: string;
  recentlyAdded: string;
  rwa: string;
  hourlyCandles: string;
  dexTrending: string;
  dexGainers: string;

  // The panels of a crypto.
  links: string;
  socials: string;
  website: string;
  whitepaper: string;
  explorer: string;
  rank: string;
}
