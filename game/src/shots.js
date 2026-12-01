// The screenshot scenes behind ?shot=start|play|harvest|end. Each one tends a real garden
// forward from a fresh world — planting, watering, harvesting and selling by the real rules,
// day after day — so every frame is what a short game really looks like and the same seed
// always gives the same frame.
import { CROPS, CROP_ORDER, DAY_LENGTH, STEP } from './config.js';
import { plotRect, SCREEN_DAY, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { EVENT_DAY_END, EVENT_YEAR_END } from './world.js';

const STEPS_PER_DAY = Math.round(DAY_LENGTH / STEP);

/** A plot's centre, in logical pixels, for bursts and the staged mouse. */
function plotCentre(row, col) {
  const rect = plotRect(row, col);
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

/** One morning's chores: harvest what's ripe, sell it, plant the empty beds, water all. */
function tendGarden(world) {
  const state = world.state;
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 6; col += 1) {
      const plot = world.plotAt(row, col);
      if (plot.crop && plot.growth >= 1) {
        const centre = plotCentre(row, col);
        if (world.harvest(row, col)) {
          world.burst(centre.x, centre.y, 'sparkle', 8);
          world.floatText(centre.x, centre.y - 30, 'Picked!', '#e8a91c');
        }
      }
    }
  }
  world.sellAll();
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 6; col += 1) {
      const plot = world.plotAt(row, col);
      if (plot.crop) continue;
      let planted = false;
      for (let offset = 0; offset < CROP_ORDER.length && !planted; offset += 1) {
        const crop = CROP_ORDER[(row + col + state.day + offset) % CROP_ORDER.length];
        if (state.seeds[crop] <= 0) {
          if (state.coins < CROPS[crop].seedPrice) continue;
          world.buySeed(crop);
        }
        state.selectedCrop = crop;
        if (world.plant(row, col) === 'planted') planted = true;
      }
    }
  }
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 6; col += 1) {
      const plot = world.plotAt(row, col);
      if (plot.crop && !plot.watered && world.water(row, col)) {
        const centre = plotCentre(row, col);
        world.burst(centre.x, centre.y - 10, 'drop', 6);
      }
    }
  }
}

/** Step the clock until the day ends (or the year does). Returns the closing events. */
function stepOneDay(world) {
  let events = 0;
  for (let i = 0; i < STEPS_PER_DAY; i += 1) {
    events = world.step(STEP);
    if (events & (EVENT_DAY_END | EVENT_YEAR_END)) break;
  }
  return events;
}

/** Step part-way through a day, to a given daylight fraction. */
function stepPartDay(world, fraction) {
  const steps = Math.round(STEPS_PER_DAY * fraction);
  for (let i = 0; i < steps; i += 1) world.step(STEP);
}

/**
 * Top the seed pouch and the purse back up, then plant every empty bed and water it all:
 * the camera wants a full garden and a pouch worth showing, and the morning's chores
 * already spent the starter purse down to pocket change.
 */
function fillBeds(world) {
  const state = world.state;
  for (const crop of CROP_ORDER) state.seeds[crop] += 3;
  state.coins = Math.max(state.coins, 48);
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 6; col += 1) {
      const plot = world.plotAt(row, col);
      if (plot.crop) continue;
      const crop = CROP_ORDER[(row + col + state.day) % CROP_ORDER.length];
      state.selectedCrop = crop;
      world.plant(row, col);
    }
  }
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 6; col += 1) {
      const plot = world.plotAt(row, col);
      if (plot.crop && !plot.watered) {
        const centre = plotCentre(row, col);
        if (world.water(row, col)) world.burst(centre.x, centre.y - 10, 'drop', 4);
      }
    }
  }
}

/** Put the staged mouse over a plot the shot wants to show off. */
function restMouseOn(world, row, col) {
  const centre = plotCentre(row, col);
  world.state.mouse.x = centre.x + 30;
  world.state.mouse.y = centre.y - 20;
  world.state.mouse.inside = true;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * earnings to show. Any other name stages the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'play') {
    tendGarden(world);
    stepOneDay(world);
    tendGarden(world);
    stepOneDay(world);
    tendGarden(world);
    stepPartDay(world, 0.55);
    fillBeds(world);
    stepPartDay(world, 0.06);
    state.selectedTool = 'can';
    restMouseOn(world, 1, 2);
    return { screen: SCREEN_PLAY, best: state.earnedTotal };
  }
  if (name === 'harvest') {
    tendGarden(world);
    stepOneDay(world);
    tendGarden(world);
    stepOneDay(world);
    tendGarden(world);
    stepOneDay(world);
    tendGarden(world);
    stepPartDay(world, 0.45);
    // Pick a few ripe crops into the basket, and leave the rest glowing for the camera.
    let picked = 0;
    for (let row = 0; row < 4 && picked < 4; row += 1) {
      for (let col = 0; col < 6 && picked < 4; col += 1) {
        const plot = world.plotAt(row, col);
        if (plot.crop && plot.growth >= 1) {
          const centre = plotCentre(row, col);
          if (world.harvest(row, col)) {
            world.burst(centre.x, centre.y, 'sparkle', 8);
            picked += 1;
          }
        }
      }
    }
    state.selectedTool = 'harvest';
    fillBeds(world);
    stepPartDay(world, 0.05);
    restMouseOn(world, 0, 4);
    return { screen: SCREEN_PLAY, best: state.earnedTotal };
  }
  if (name === 'day') {
    tendGarden(world);
    stepOneDay(world);
    return { screen: SCREEN_DAY, best: state.earnedTotal };
  }
  if (name === 'end') {
    for (let day = 0; day < 28; day += 1) {
      tendGarden(world);
      const events = stepOneDay(world);
      if (events & EVENT_YEAR_END) break;
    }
    world.sellAll();
    return { screen: SCREEN_OVER, best: state.earnedTotal };
  }
  // start: a lush morning garden behind the title, beds full at every stage of growth.
  tendGarden(world);
  stepOneDay(world);
  tendGarden(world);
  stepPartDay(world, 0.35);
  fillBeds(world);
  stepPartDay(world, 0.06);
  state.coins = Math.max(state.coins, 64);
  state.harvest.sunpetal = 2;
  state.harvest.moonberry = 1;
  state.selectedTool = 'can';
  restMouseOn(world, 2, 3);
  return { screen: SCREEN_TITLE, best: 0 };
}
