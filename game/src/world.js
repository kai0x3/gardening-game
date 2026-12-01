// The garden's rules and state, with no drawing and no browser in it: the beds and plots,
// planting, watering, growth, harvest, the shop and the day/season cycle. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react without the world
// knowing about screens or sound.
import { BEDS, CROPS, CROP_ORDER, DAY_LENGTH, DAYS_PER_SEASON, SEASONS_PER_YEAR, START_COINS, START_SEEDS } from './config.js';
import { hashDay } from './random.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_DAY_END = 8;
export const EVENT_YEAR_END = 16;
export const EVENT_SELL = 32;
export const EVENT_BUY = 64;

/** Growth stage from progress: 0 seed, 1 sprout, 2 leafy, 3 budding, 4 ripe. */
export function growthStage(progress) {
  if (progress >= 1) return 4;
  if (progress >= 0.66) return 3;
  if (progress >= 0.33) return 2;
  if (progress > 0) return 1;
  return 0;
}

/** Weather for a day number (1-based), rolled from the seed: rain waters every plot free. */
export function weatherForDay(seed, day) {
  const roll = hashDay(seed, day);
  if (roll < 0.22) return 'rain';
  if (roll < 0.5) return 'cloudy';
  return 'sunny';
}

export function createWorld(seed) {
  const plots = [];
  for (let index = 0; index < BEDS.rows * BEDS.cols; index += 1) {
    plots.push({ crop: null, growth: 0, watered: false });
  }
  const state = {
    plots,
    seeds: { ...START_SEEDS },
    harvest: { sunpetal: 0, moonberry: 0, corngold: 0, pumpkin: 0, turnip: 0, melon: 0 },
    coins: START_COINS,
    day: 1,
    dayTime: 0.25,
    season: 0,
    seasonDay: 1,
    weather: weatherForDay(seed, 1),
    selectedCrop: 'sunpetal',
    selectedTool: 'can',
    mouse: { x: 640, y: 360, inside: false },
    particles: [],
    floats: [],
    time: 0,
    earnedTotal: 0,
    harvestedTotal: 0,
    plantedTotal: 0,
    wateredTotal: 0,
    dayStats: { planted: 0, watered: 0, harvested: 0, earned: 0 },
    lastSummary: null,
    yearOver: false,
    seed,
  };

  function seasonIndex() {
    return Math.min(SEASONS_PER_YEAR - 1, Math.floor((state.day - 1) / DAYS_PER_SEASON));
  }

  function seasonDay() {
    return ((state.day - 1) % DAYS_PER_SEASON) + 1;
  }

  function plotAt(row, col) {
    if (row < 0 || row >= BEDS.rows || col < 0 || col >= BEDS.cols) return null;
    return state.plots[row * BEDS.cols + col];
  }

  function burst(x, y, kind, count) {
    for (let i = 0; i < count; i += 1) {
      state.particles.push({
        x, y, kind,
        vx: (Math.random() - 0.5) * 90,
        vy: kind === 'drop' ? 60 + Math.random() * 80 : -40 - Math.random() * 60,
        life: 0.6 + Math.random() * 0.4,
        age: 0,
        size: 2 + Math.random() * 3,
      });
    }
  }

  function floatText(x, y, text, color) {
    state.floats.push({ x, y, text, color, age: 0, life: 1.1 });
  }

  function reset() {
    for (const plot of state.plots) {
      plot.crop = null;
      plot.growth = 0;
      plot.watered = false;
    }
    state.seeds = { ...START_SEEDS };
    for (const key of CROP_ORDER) state.harvest[key] = 0;
    state.coins = START_COINS;
    state.day = 1;
    state.dayTime = 0.25;
    state.season = 0;
    state.seasonDay = 1;
    state.weather = weatherForDay(seed, 1);
    state.selectedCrop = 'sunpetal';
    state.selectedTool = 'can';
    state.particles.length = 0;
    state.floats.length = 0;
    state.time = 0;
    state.earnedTotal = 0;
    state.harvestedTotal = 0;
    state.plantedTotal = 0;
    state.wateredTotal = 0;
    state.dayStats = { planted: 0, watered: 0, harvested: 0, earned: 0 };
    state.lastSummary = null;
    state.yearOver = false;
  }

  /** Plant the selected seed in a plot; returns 'planted', 'no-seed' or 'occupied'. */
  function plant(row, col) {
    const plot = plotAt(row, col);
    if (!plot || plot.crop) return 'occupied';
    const crop = state.selectedCrop;
    if (state.seeds[crop] <= 0) return 'no-seed';
    state.seeds[crop] -= 1;
    plot.crop = crop;
    plot.growth = 0;
    plot.watered = false;
    state.plantedTotal += 1;
    state.dayStats.planted += 1;
    return 'planted';
  }

  /** Water a planted plot; returns true when the can actually poured. */
  function water(row, col) {
    const plot = plotAt(row, col);
    if (!plot || !plot.crop || plot.watered) return false;
    plot.watered = true;
    state.wateredTotal += 1;
    state.dayStats.watered += 1;
    return true;
  }

  /** Harvest a ripe plot into the basket; returns the crop key or null. */
  function harvest(row, col) {
    const plot = plotAt(row, col);
    if (!plot || !plot.crop || plot.growth < 1) return null;
    const crop = plot.crop;
    state.harvest[crop] += 1;
    state.harvestedTotal += 1;
    state.dayStats.harvested += 1;
    plot.crop = null;
    plot.growth = 0;
    plot.watered = false;
    return crop;
  }

  /** Sell the whole harvest basket at market; returns the coins earned. */
  function sellAll() {
    let earned = 0;
    for (const key of CROP_ORDER) {
      earned += state.harvest[key] * CROPS[key].sell;
      state.harvest[key] = 0;
    }
    if (earned > 0) {
      state.coins += earned;
      state.earnedTotal += earned;
      state.dayStats.earned += earned;
    }
    return earned;
  }

  /** Buy one seed of a crop; returns true when the purse covered it. */
  function buySeed(cropKey) {
    const price = CROPS[cropKey].seedPrice;
    if (state.coins < price) return false;
    state.coins -= price;
    state.seeds[cropKey] += 1;
    return true;
  }

  function basketValue() {
    let value = 0;
    for (const key of CROP_ORDER) value += state.harvest[key] * CROPS[key].sell;
    return value;
  }

  /** Close the day: the sun sets, the soil dries, and a new day (or the year's end) begins. */
  function endDay() {
    const summary = { ...state.dayStats, day: state.day, season: seasonIndex() };
    state.lastSummary = summary;
    state.dayStats = { planted: 0, watered: 0, harvested: 0, earned: 0 };
    for (const plot of state.plots) plot.watered = false;
    if (state.day >= DAYS_PER_SEASON * SEASONS_PER_YEAR) {
      state.yearOver = true;
      return EVENT_YEAR_END;
    }
    state.day += 1;
    state.dayTime = 0;
    state.season = seasonIndex();
    state.seasonDay = seasonDay();
    state.weather = weatherForDay(seed, state.day);
    if (state.weather === 'rain') {
      for (const plot of state.plots) if (plot.crop) plot.watered = true;
    }
    return EVENT_DAY_END;
  }

  /**
   * One fixed step: the sun crosses the sky, watered crops grow (faster in their own season),
   * and the day ends cleanly when daylight runs out.
   */
  function step(dt) {
    let events = 0;
    state.time += dt;
    state.dayTime += dt / DAY_LENGTH;
    const season = seasonIndex();
    for (const plot of state.plots) {
      if (!plot.crop || !plot.watered || plot.growth >= 1) continue;
      const crop = CROPS[plot.crop];
      const inSeason = crop.inSeason === season ? 1.5 : 1;
      plot.growth = Math.min(1, plot.growth + (dt / DAY_LENGTH) * (1 / crop.daysToMature) * inSeason);
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const particle = state.particles[i];
      particle.age += dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      if (particle.kind === 'drop') particle.vy += 260 * dt;
      if (particle.age >= particle.life) state.particles.splice(i, 1);
    }
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      const item = state.floats[i];
      item.age += dt;
      item.y -= 34 * dt;
      if (item.age >= item.life) state.floats.splice(i, 1);
    }
    if (state.dayTime >= 1) {
      state.dayTime = 1;
      events |= endDay();
    }
    return events;
  }

  reset();
  return {
    state, reset, plant, water, harvest, sellAll, buySeed, basketValue,
    seasonIndex, seasonDay, plotAt, burst, floatText, endDay, step,
  };
}
