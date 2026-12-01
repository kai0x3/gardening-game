// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, play, paused, day summary and year over.
//
// ?seed=N fixes the weather and the garden. ?shot=start|play|harvest|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, CROPS, CROP_ORDER, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_DAY_END, EVENT_YEAR_END } from './world.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, hitTest, plotRect, SCREEN_DAY, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const audio = createAudio();
const renderer = createRenderer(canvas);
const input = createInput(canvas, (x, y) => renderer.toLogical(x, y));

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startYear() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds, water them, and harvest when they are ripe.');
  }

  function closeDay(events) {
    if (events & EVENT_YEAR_END) {
      screen = SCREEN_OVER;
      audio.seasonEnd();
      if (world.state.earnedTotal > best) {
        best = world.state.earnedTotal;
        saveBest(best);
      }
      announce(`The year is done. You earned ${world.state.earnedTotal} coins.`);
    } else if (events & EVENT_DAY_END) {
      screen = SCREEN_DAY;
      audio.dayEnd();
      announce(`Day ${world.state.lastSummary.day} is done.`);
    }
  }

  /** What a click on a garden plot does, by the tool in hand. */
  function usePlot(row, col) {
    const state = world.state;
    const plot = world.plotAt(row, col);
    if (!plot) return;
    const rect = plotRect(row, col);
    const centreX = rect.x + rect.w / 2;
    const centreY = rect.y + rect.h / 2;
    if (state.selectedTool === 'harvest') {
      const crop = world.harvest(row, col);
      if (crop) {
        audio.harvest();
        world.burst(centreX, centreY, 'sparkle', 10);
        world.floatText(centreX, centreY - 34, `${CROPS[crop].name}!`, '#e8a91c');
        announce(`Harvested ${CROPS[crop].name}.`);
      } else if (plot.crop && !plot.watered) {
        if (world.water(row, col)) {
          audio.water();
          world.burst(centreX, centreY - 10, 'drop', 8);
        }
      } else {
        audio.error();
      }
      return;
    }
    if (state.selectedTool === 'can') {
      if (plot.crop && !plot.watered) {
        if (world.water(row, col)) {
          audio.water();
          world.burst(centreX, centreY - 10, 'drop', 10);
        }
      } else if (plot.crop && plot.growth >= 1) {
        const crop = world.harvest(row, col);
        if (crop) {
          audio.harvest();
          world.burst(centreX, centreY, 'sparkle', 10);
          world.floatText(centreX, centreY - 34, `${CROPS[crop].name}!`, '#e8a91c');
        }
      } else if (!plot.crop) {
        const result = world.plant(row, col);
        if (result === 'planted') {
          audio.plant();
          world.burst(centreX, centreY, 'sparkle', 4);
        } else {
          audio.error();
          announce(result === 'no-seed' ? `No ${CROPS[state.selectedCrop].name} seeds. Buy some at the market.` : 'That bed is already planted.');
        }
      } else {
        audio.error();
      }
      return;
    }
    // Seed tool: plant the selected seed in an empty bed.
    if (!plot.crop) {
      const result = world.plant(row, col);
      if (result === 'planted') {
        audio.plant();
        world.burst(centreX, centreY, 'sparkle', 4);
      } else {
        audio.error();
        announce(`No ${CROPS[state.selectedCrop].name} seeds. Buy some at the market.`);
      }
    } else if (plot.growth >= 1) {
      const crop = world.harvest(row, col);
      if (crop) {
        audio.harvest();
        world.burst(centreX, centreY, 'sparkle', 10);
      }
    } else if (!plot.watered) {
      if (world.water(row, col)) {
        audio.water();
        world.burst(centreX, centreY - 10, 'drop', 8);
      }
    }
  }

  function handleClick(point) {
    if (screen !== SCREEN_PLAY) return;
    const hit = hitTest(point.x, point.y);
    const state = world.state;
    if (hit.kind === 'endday') {
      closeDay(world.endDay());
    } else if (hit.kind === 'sell') {
      const earned = world.sellAll();
      if (earned > 0) {
        audio.coin();
        announce(`Sold the harvest for ${earned} coins.`);
      } else {
        audio.error();
      }
    } else if (hit.kind === 'market') {
      if (world.buySeed(hit.crop)) {
        audio.coin();
        state.selectedCrop = hit.crop;
        state.selectedTool = 'seed';
      } else {
        audio.error();
        announce(`Not enough coins for ${CROPS[hit.crop].name} seeds.`);
      }
    } else if (hit.kind === 'seed') {
      state.selectedCrop = hit.crop;
      state.selectedTool = 'seed';
      audio.plant();
    } else if (hit.kind === 'tool') {
      state.selectedTool = hit.tool;
      audio.plant();
    } else if (hit.kind === 'plot') {
      usePlot(hit.row, hit.col);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const seedKey = input.takeSeedKey();
    const toolKey = input.takeToolKey();
    const state = world.state;
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (seedKey >= 0) {
      state.selectedCrop = CROP_ORDER[seedKey];
      state.selectedTool = 'seed';
    }
    if (toolKey) state.selectedTool = toolKey;
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startYear();
      return;
    }
    if (screen === SCREEN_DAY) {
      if (actions & ACTION_CONFIRM) {
        screen = SCREEN_PLAY;
        announce(`Day ${state.day}.`);
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    // SCREEN_PLAY
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_CONFIRM | ACTION_END_DAY)) {
      closeDay(world.endDay());
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title's garden idles: the sun drifts, nothing grows.
      world.state.time += STEP;
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP);
    if (events & (EVENT_DAY_END | EVENT_YEAR_END)) closeDay(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // The mouse lives in the input; the world and the renderer read it from the state.
    world.state.mouse.x = input.mouse.x;
    world.state.mouse.y = input.mouse.y;
    world.state.mouse.inside = input.mouse.inside;
    handleActions();
    for (const click of input.takeClicks()) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startYear();
      else if (screen === SCREEN_DAY) screen = SCREEN_PLAY;
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      else handleClick(click);
    }
    while (accumulator >= STEP) {
      step();
      accumulator -= STEP;
      if (screen !== SCREEN_TITLE && screen !== SCREEN_PLAY) {
        accumulator = 0;
        break;
      }
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the sun set unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  window.addEventListener('keydown', () => audio.unlock(), { once: true });

  announce('Verdant Acres. Press Space or click to start gardening.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
