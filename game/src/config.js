// Verdant Acres — every tuning number, crop, season and colour in one place.
// The garden is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds of daylight in one garden day. */
export const DAY_LENGTH = 75;

/** Days in one season; a year is four seasons, 28 days. */
export const DAYS_PER_SEASON = 7;
export const SEASONS_PER_YEAR = 4;

/** Starting purse and starter seed pouch. */
export const START_COINS = 40;
export const START_SEEDS = { sunpetal: 5, moonberry: 3, corngold: 2, turnip: 0, pumpkin: 0, melon: 0 };

/**
 * The six crops of Verdant Acres. daysToMature is how many watered days a crop needs;
 * inSeason is the season whose sun it loves (it grows half again as fast then).
 * sell is what one harvested crop fetches at market.
 */
export const CROPS = {
  sunpetal: { key: '1', name: 'Sunpetal', daysToMature: 2, seedPrice: 3, sell: 8, inSeason: 0, blurb: 'Quick golden blooms. Spring loves them.' },
  moonberry: { key: '2', name: 'Moonberry', daysToMature: 3, seedPrice: 6, sell: 16, inSeason: 1, blurb: 'Sweet violet berries. A summer favourite.' },
  corngold: { key: '3', name: 'Golden Corn', daysToMature: 4, seedPrice: 8, sell: 22, inSeason: 1, blurb: 'Tall golden cobs. Loves long summer days.' },
  pumpkin: { key: '4', name: 'Ember Pumpkin', daysToMature: 5, seedPrice: 10, sell: 30, inSeason: 2, blurb: 'Big round autumn pumpkins, worth the wait.' },
  turnip: { key: '5', name: 'Frost Turnip', daysToMature: 3, seedPrice: 5, sell: 13, inSeason: 3, blurb: 'Hardy pale roots that shrug off the snow.' },
  melon: { key: '6', name: 'Star Melon', daysToMature: 6, seedPrice: 14, sell: 42, inSeason: 0, blurb: 'The prize melon. Slow, dear, and splendid.' },
};
export const CROP_ORDER = ['sunpetal', 'moonberry', 'corngold', 'pumpkin', 'turnip', 'melon'];

/** The garden beds: 4 beds, 6 plots each. */
export const BEDS = { rows: 4, cols: 6 };

/** Season names and the palette each one paints the garden in. */
export const SEASONS = [
  { name: 'Spring', skyTop: '#a8d8f0', skyBottom: '#e6f5d8', grass: '#79c94f', grassDark: '#5da83a', soil: '#8a5a33', soilWet: '#5f3d22', leaf: '#4da33c', accent: '#ff8fb3' },
  { name: 'Summer', skyTop: '#7ec8f7', skyBottom: '#fff3b0', grass: '#4fb368', grassDark: '#3a9a52', soil: '#96683c', soilWet: '#6b4526', leaf: '#2f8f46', accent: '#ffd23e' },
  { name: 'Autumn', skyTop: '#f2b880', skyBottom: '#f9e8c8', grass: '#c98f3d', grassDark: '#a8742c', soil: '#7a4a28', soilWet: '#54301a', leaf: '#c96a1e', accent: '#ff7a3d' },
  { name: 'Winter', skyTop: '#c3d4e8', skyBottom: '#f2f6fb', grass: '#9db8a4', grassDark: '#7fa088', soil: '#6b4a30', soilWet: '#4a3120', leaf: '#5d8a7a', accent: '#9fd8ff' },
];

/** Weather kinds, one rolled per day: rain waters every plot for free. */
export const WEATHER = {
  sunny: { name: 'Sunny', icon: '☀' },
  cloudy: { name: 'Cloudy', icon: '☁' },
  rain: { name: 'Rainy', icon: '☂' },
};

export const PALETTE = {
  panel: '#fff8e7',
  panelEdge: '#d9c49a',
  ink: '#3a2c1a',
  muted: '#8a755a',
  gold: '#e8a91c',
  green: '#3f8f3a',
  red: '#c0392b',
  water: '#3fa7d6',
  shadow: 'rgba(58, 44, 26, 0.16)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best season's earnings are kept between visits (this browser only). */
export const BEST_KEY = 'verdant-acres.best';
