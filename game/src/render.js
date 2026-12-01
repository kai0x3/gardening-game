// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 garden
// is scaled to fit the window and centred, the margin filled with the backdrop colour.
// Every plant, the watering can, the panels and the calendar are drawn in code — no images.
import { BEDS, CROPS, CROP_ORDER, FIELD, FONT, PALETTE, SEASONS, WEATHER } from './config.js';
import { growthStage } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_DAY = 'day';
export const SCREEN_OVER = 'over';

/** Panel and garden geometry, in logical pixels. */
export const LAYOUT = {
  topH: 64,
  left: { x: 8, y: 72, w: 200, h: 640 },
  garden: { x: 216, y: 72, w: 776, h: 640 },
  right: { x: 1000, y: 72, w: 272, h: 640 },
  endDayButton: { x: 1120, y: 12, w: 140, h: 40 },
  sellButton: { x: 16, y: 584, w: 184, h: 36 },
};

const SEED_ROW = { x: 16, y: 106, h: 40, gap: 4 };
const BASKET_ROW = { x: 16, y: 406, h: 22, gap: 2 };
const MARKET_ROW = { x: 1008, y: 336, h: 36, gap: 4 };
const TOOL_ROW = { x: 1008, y: 612, h: 36, w: 84, gap: 8 };
const CALENDAR = { x: 1008, y: 140, cellW: 37, cellH: 30, gap: 2 };

function inRect(x, y, rect) {
  return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

/** Which plot, if any, a logical point falls on. */
export function plotAtPoint(x, y) {
  const garden = LAYOUT.garden;
  if (x < garden.x || x >= garden.x + garden.w || y < garden.y || y >= garden.y + garden.h) return null;
  const col = Math.floor((x - garden.x) / (garden.w / BEDS.cols));
  const row = Math.floor((y - garden.y) / (garden.h / BEDS.rows));
  if (row < 0 || row >= BEDS.rows || col < 0 || col >= BEDS.cols) return null;
  return { row, col };
}

export function plotRect(row, col) {
  const garden = LAYOUT.garden;
  const w = garden.w / BEDS.cols;
  const h = garden.h / BEDS.rows;
  return { x: garden.x + col * w + 7, y: garden.y + row * h + 7, w: w - 14, h: h - 14 };
}

/** What a click on the interface means: a plot, a seed row, a market row, a tool or a button. */
export function hitTest(x, y) {
  if (inRect(x, y, LAYOUT.endDayButton)) return { kind: 'endday' };
  if (inRect(x, y, LAYOUT.sellButton)) return { kind: 'sell' };
  for (let i = 0; i < CROP_ORDER.length; i += 1) {
    if (inRect(x, y, { x: SEED_ROW.x, y: SEED_ROW.y + i * (SEED_ROW.h + SEED_ROW.gap), w: LAYOUT.left.w - 16, h: SEED_ROW.h })) {
      return { kind: 'seed', crop: CROP_ORDER[i] };
    }
    if (inRect(x, y, { x: MARKET_ROW.x, y: MARKET_ROW.y + i * (MARKET_ROW.h + MARKET_ROW.gap), w: LAYOUT.right.w - 16, h: MARKET_ROW.h })) {
      return { kind: 'market', crop: CROP_ORDER[i] };
    }
  }
  const tools = ['seed', 'can', 'harvest'];
  for (let i = 0; i < tools.length; i += 1) {
    if (inRect(x, y, { x: TOOL_ROW.x + i * (TOOL_ROW.w + TOOL_ROW.gap), y: TOOL_ROW.y, w: TOOL_ROW.w, h: TOOL_ROW.h })) {
      return { kind: 'tool', tool: tools[i] };
    }
  }
  const plot = plotAtPoint(x, y);
  if (plot) return { kind: 'plot', row: plot.row, col: plot.col };
  return { kind: 'none' };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  canvas.style.cursor = 'none';

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Window (CSS) pixels to logical garden pixels. */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const px = (clientX - rect.left) * ratio;
    const py = (clientY - rect.top) * ratio;
    return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align = 'left', bold = false) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + w, y, x + w, y + h, radius);
    context.arcTo(x + w, y + h, x, y + h, radius);
    context.arcTo(x, y + h, x, y, radius);
    context.arcTo(x, y, x + w, y, radius);
    context.closePath();
  }

  function panel(x, y, w, h) {
    context.fillStyle = PALETTE.shadow;
    roundRect(x + 3, y + 4, w, h, 12);
    context.fill();
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    roundRect(x, y, w, h, 12);
    context.stroke();
  }

  function leaf(x, y, length, angle, color) {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(length / 2, 0, length / 2, length / 4.5, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function stem(x, y, height, color) {
    context.strokeStyle = color;
    context.lineWidth = 4;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x, y - height);
    context.stroke();
  }

  /** One crop plant, drawn for its growth stage. `s` is the plant's size in pixels. */
  function drawCropPlant(cropKey, stage, cx, baseY, s, time, wobble) {
    const sway = Math.sin(time * 1.6 + wobble) * 2;
    const green = '#3f8f3a';
    if (stage === 0) {
      context.fillStyle = '#6b4a30';
      context.beginPath();
      context.ellipse(cx, baseY - 4, s * 0.22, s * 0.07, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#e8d9a0';
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.arc(cx + i * 7, baseY - 8, 2.5, 0, Math.PI * 2);
        context.fill();
      }
      return;
    }
    const height = stage === 1 ? s * 0.22 : stage === 2 ? s * 0.42 : s * 0.52;
    stem(cx, baseY, height, green);
    leaf(cx, baseY - height * 0.45, s * 0.3, -0.7 + sway * 0.02, green);
    leaf(cx, baseY - height * 0.6, s * 0.3, Math.PI + 0.7, green);
    if (stage >= 2) {
      leaf(cx, baseY - height * 0.25, s * 0.34, -1.1, '#57a83e');
      leaf(cx, baseY - height * 0.3, s * 0.34, Math.PI + 1.1, '#57a83e');
    }
    const topY = baseY - height + sway;
    if (stage === 3) {
      context.fillStyle = cropKey === 'sunpetal' ? '#ffd23e' : cropKey === 'moonberry' ? '#9b6dd6' : cropKey === 'corngold' ? '#f2c94c' : cropKey === 'pumpkin' ? '#ff8c42' : cropKey === 'turnip' ? '#dfe9f5' : '#7ee081';
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.arc(cx + i * 9, topY - 2, 4.5, 0, Math.PI * 2);
        context.fill();
      }
      return;
    }
    if (stage < 4) return;
    // Ripe fruit: each crop is recognisable at a glance.
    if (cropKey === 'sunpetal') {
      context.fillStyle = '#ffd23e';
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2;
        context.beginPath();
        context.ellipse(cx + Math.cos(angle) * s * 0.16, topY + Math.sin(angle) * s * 0.16, s * 0.13, s * 0.07, angle, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = '#e8862a';
      context.beginPath();
      context.arc(cx, topY, s * 0.11, 0, Math.PI * 2);
      context.fill();
    } else if (cropKey === 'moonberry') {
      context.fillStyle = '#7a4fc0';
      const spots = [[-12, -4], [10, -8], [0, 6], [-2, -14], [14, 4]];
      for (const [dx, dy] of spots) {
        context.beginPath();
        context.arc(cx + dx, topY + dy, 7, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = '#c9a7f5';
      context.beginPath();
      context.arc(cx - 12, topY - 7, 2, 0, Math.PI * 2);
      context.fill();
    } else if (cropKey === 'corngold') {
      context.fillStyle = '#f2c94c';
      roundRect(cx - 9, topY - 34, 18, 34, 8);
      context.fill();
      context.strokeStyle = '#d9a91c';
      context.lineWidth = 1.5;
      for (let i = 1; i <= 3; i += 1) {
        context.beginPath();
        context.moveTo(cx - 9, topY - 34 + i * 8);
        context.lineTo(cx + 9, topY - 34 + i * 8);
        context.stroke();
      }
      leaf(cx, topY - 4, s * 0.3, -0.5, '#57a83e');
    } else if (cropKey === 'pumpkin') {
      context.fillStyle = '#ff8c42';
      context.beginPath();
      context.ellipse(cx, baseY - s * 0.2, s * 0.3, s * 0.24, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#e06a1e';
      context.lineWidth = 2;
      for (const dx of [-12, 0, 12]) {
        context.beginPath();
        context.ellipse(cx + dx, baseY - s * 0.2, 6, s * 0.24, 0, -Math.PI / 2, Math.PI / 2);
        context.stroke();
      }
      stem(cx, baseY - s * 0.42, 10, '#3f8f3a');
    } else if (cropKey === 'turnip') {
      context.fillStyle = '#f2f6fb';
      context.beginPath();
      context.arc(cx, baseY - s * 0.14, s * 0.16, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#c9d8ea';
      context.beginPath();
      context.arc(cx - 5, baseY - s * 0.18, s * 0.06, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillStyle = '#4fae4f';
      context.beginPath();
      context.ellipse(cx, baseY - s * 0.18, s * 0.26, s * 0.19, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#2f7a2f';
      context.lineWidth = 2;
      for (const dx of [-14, 0, 14]) {
        context.beginPath();
        context.moveTo(cx + dx, baseY - s * 0.34);
        context.lineTo(cx + dx, baseY - s * 0.02);
        context.stroke();
      }
      context.fillStyle = '#ffd23e';
      context.beginPath();
      context.arc(cx, baseY - s * 0.18, 4, 0, Math.PI * 2);
      context.fill();
    }
  }

  /** The watering can, drawn in the gardener's hand at the mouse. */
  function drawWateringCan(x, y, scale) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.rotate(-0.12);
    context.fillStyle = '#3fa7d6';
    roundRect(-22, -16, 44, 30, 8);
    context.fill();
    context.fillStyle = '#2f8fb8';
    context.beginPath();
    context.moveTo(20, -8);
    context.lineTo(40, -26);
    context.lineTo(44, -20);
    context.lineTo(24, 2);
    context.closePath();
    context.fill();
    context.strokeStyle = '#2f8fb8';
    context.lineWidth = 5;
    context.beginPath();
    context.arc(-24, -2, 12, Math.PI * 0.6, Math.PI * 1.5);
    context.stroke();
    context.fillStyle = '#e8f6fd';
    context.fillRect(-14, -22, 26, 5);
    context.restore();
  }

  function drawSeedPacket(x, y, scale, cropKey) {
    const colors = { sunpetal: '#ffd23e', moonberry: '#9b6dd6', corngold: '#f2c94c', pumpkin: '#ff8c42', turnip: '#dfe9f5', melon: '#7ee081' };
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.rotate(0.1);
    context.fillStyle = colors[cropKey] || '#ffd23e';
    roundRect(-16, -20, 32, 40, 5);
    context.fill();
    context.strokeStyle = '#3a2c1a';
    context.lineWidth = 2;
    roundRect(-16, -20, 32, 40, 5);
    context.stroke();
    context.fillStyle = '#3a2c1a';
    context.beginPath();
    context.arc(0, -4, 7, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawBasketCursor(x, y, scale) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.fillStyle = '#b07a3e';
    context.beginPath();
    context.moveTo(-20, -6);
    context.lineTo(20, -6);
    context.lineTo(14, 14);
    context.lineTo(-14, 14);
    context.closePath();
    context.fill();
    context.strokeStyle = '#8a5a2a';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, -6, 16, Math.PI, 0);
    context.stroke();
    context.fillStyle = '#ff8c42';
    context.beginPath();
    context.arc(-8, -10, 6, 0, Math.PI * 2);
    context.arc(8, -12, 6, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawSky(state) {
    const season = SEASONS[state.season];
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, season.skyTop);
    gradient.addColorStop(1, season.skyBottom);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Distant hills.
    context.fillStyle = season.grassDark;
    context.beginPath();
    context.ellipse(180, 96, 260, 46, 0, Math.PI, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.ellipse(1120, 100, 300, 54, 0, Math.PI, Math.PI * 2);
    context.fill();
  }

  /** A small weather glyph drawn in code: sun, cloud, or rain cloud. */
  function drawWeatherIcon(kind, x, y, size) {
    if (kind === 'sunny') {
      context.fillStyle = '#ffd23e';
      context.beginPath();
      context.arc(x, y, size * 0.5, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#ffd23e';
      context.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2;
        context.beginPath();
        context.moveTo(x + Math.cos(angle) * size * 0.7, y + Math.sin(angle) * size * 0.7);
        context.lineTo(x + Math.cos(angle) * size, y + Math.sin(angle) * size);
        context.stroke();
      }
      return;
    }
    context.fillStyle = '#8b93a3';
    context.beginPath();
    context.arc(x - size * 0.3, y, size * 0.42, 0, Math.PI * 2);
    context.arc(x + size * 0.3, y, size * 0.42, 0, Math.PI * 2);
    context.arc(x, y - size * 0.25, size * 0.45, 0, Math.PI * 2);
    context.fill();
    if (kind === 'rain') {
      context.fillStyle = '#3fa7d6';
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.arc(x + i * size * 0.4, y + size * 0.7, size * 0.12, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  /** A water droplet glyph, filled when the bed is wet, an outline when it is thirsty. */
  function drawDroplet(x, y, size, filled) {
    context.beginPath();
    context.moveTo(x, y - size);
    context.quadraticCurveTo(x + size * 0.8, y + size * 0.2, x, y + size * 0.8);
    context.quadraticCurveTo(x - size * 0.8, y + size * 0.2, x, y - size);
    context.closePath();
    if (filled) {
      context.fillStyle = '#3fa7d6';
      context.fill();
    } else {
      context.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      context.lineWidth = 2;
      context.stroke();
    }
  }

  function drawTopBar(state) {
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, FIELD.width, LAYOUT.topH);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, LAYOUT.topH - 3, FIELD.width, 3);
    text('VERDANT ACRES', 20, 40, 26, PALETTE.ink, 'left', true);
    const season = SEASONS[state.season];
    const dayLabel = `${season.name} · Day ${state.day} of 28`;
    text(dayLabel, 640, 28, 22, PALETTE.ink, 'center', true);
    // The day's sun track: a thin arc the sun crosses as daylight passes.
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(540, 56);
    context.quadraticCurveTo(640, 40, 740, 56);
    context.stroke();
    const t = Math.max(0, Math.min(1, state.dayTime));
    const sunX = 540 + 200 * t;
    const sunY = 56 - Math.sin(t * Math.PI) * 16;
    context.fillStyle = '#ffd23e';
    context.beginPath();
    context.arc(sunX, sunY, 8, 0, Math.PI * 2);
    context.fill();
    const weather = WEATHER[state.weather];
    drawWeatherIcon(state.weather, 862, 32, 12);
    text(weather.name, 880, 40, 20, PALETTE.ink, 'left');
    context.fillStyle = '#e8a91c';
    context.beginPath();
    context.arc(968, 32, 10, 0, Math.PI * 2);
    context.fill();
    text('c', 968, 36, 13, '#ffffff', 'center', true);
    text(`${state.coins} coin${state.coins === 1 ? '' : 's'}`, 984, 40, 20, PALETTE.ink, 'left', true);
    const button = LAYOUT.endDayButton;
    context.fillStyle = '#3f8f3a';
    roundRect(button.x, button.y, button.w, button.h, 10);
    context.fill();
    text('End Day', button.x + button.w / 2, button.y + 27, 19, '#ffffff', 'center', true);
  }

  function drawSeedPouch(state) {
    const left = LAYOUT.left;
    text('SEED POUCH', left.x + 8, 96, 15, PALETTE.muted, 'left', true);
    for (let i = 0; i < CROP_ORDER.length; i += 1) {
      const key = CROP_ORDER[i];
      const crop = CROPS[key];
      const y = SEED_ROW.y + i * (SEED_ROW.h + SEED_ROW.gap);
      const selected = state.selectedCrop === key && state.selectedTool === 'seed';
      if (selected) {
        context.fillStyle = '#ffe9a8';
        roundRect(SEED_ROW.x, y, left.w - 16, SEED_ROW.h, 8);
        context.fill();
      }
      const colors = { sunpetal: '#ffd23e', moonberry: '#9b6dd6', corngold: '#f2c94c', pumpkin: '#ff8c42', turnip: '#dfe9f5', melon: '#7ee081' };
      context.fillStyle = colors[key];
      context.beginPath();
      context.arc(SEED_ROW.x + 16, y + 20, 9, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#3a2c1a';
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(SEED_ROW.x + 16, y + 20, 9, 0, Math.PI * 2);
      context.stroke();
      text(`${crop.key} ${crop.name}`, SEED_ROW.x + 32, y + 18, 14, PALETTE.ink, 'left', true);
      text(`${crop.daysToMature}d · ${crop.seedPrice}c`, SEED_ROW.x + 32, y + 35, 12, PALETTE.muted, 'left');
      text(`×${state.seeds[key]}`, SEED_ROW.x + left.w - 20, y + 25, 17, state.seeds[key] > 0 ? PALETTE.ink : PALETTE.red, 'right', true);
    }
    text('HARVEST BASKET', left.x + 8, 396, 15, PALETTE.muted, 'left', true);
    for (let i = 0; i < CROP_ORDER.length; i += 1) {
      const key = CROP_ORDER[i];
      const count = state.harvest[key];
      const y = BASKET_ROW.y + i * (BASKET_ROW.h + BASKET_ROW.gap);
      text(CROPS[key].name, BASKET_ROW.x + 4, y + 16, 13, count > 0 ? PALETTE.ink : '#c9bda6', 'left');
      text(count > 0 ? `×${count} · ${count * CROPS[key].sell}c` : '—', BASKET_ROW.x + left.w - 20, y + 16, 13, count > 0 ? PALETTE.ink : '#c9bda6', 'right');
    }
    const button = LAYOUT.sellButton;
    let value = 0;
    for (const key of CROP_ORDER) value += state.harvest[key] * CROPS[key].sell;
    context.fillStyle = value > 0 ? '#e8a91c' : '#c9bda6';
    roundRect(button.x, button.y, button.w, button.h, 10);
    context.fill();
    text(`SELL ALL  ·  ${value}c`, button.x + button.w / 2, button.y + 24, 16, '#ffffff', 'center', true);
    text('Click a bed to plant, water,', left.x + 8, 652, 12, PALETTE.muted, 'left');
    text('harvest a ripe crop.', left.x + 8, 670, 12, PALETTE.muted, 'left');
    text('1–6 seeds · W can · H pick', left.x + 8, 688, 12, PALETTE.muted, 'left');
    text('Space ends day · P pauses', left.x + 8, 704, 12, PALETTE.muted, 'left');
  }

  function drawSeasonCalendar(state) {
    const right = LAYOUT.right;
    const season = SEASONS[state.season];
    text('SEASON CALENDAR', right.x + 8, 96, 15, PALETTE.muted, 'left', true);
    text(`${season.name} · Day ${state.seasonDay} of 7`, right.x + 8, 122, 18, PALETTE.ink, 'left', true);
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 7; col += 1) {
        const day = row * 7 + col + 1;
        const x = CALENDAR.x + col * (CALENDAR.cellW + CALENDAR.gap);
        const y = CALENDAR.y + row * (CALENDAR.cellH + CALENDAR.gap);
        const daySeason = Math.floor((day - 1) / 7);
        context.fillStyle = day === state.day ? '#ffe9a8' : day < state.day ? '#efe3c8' : SEASONS[daySeason].grass + '55';
        roundRect(x, y, CALENDAR.cellW, CALENDAR.cellH, 6);
        context.fill();
        if (day === state.day) {
          context.strokeStyle = '#e8a91c';
          context.lineWidth = 2.5;
          roundRect(x, y, CALENDAR.cellW, CALENDAR.cellH, 6);
          context.stroke();
        }
        text(String(day), x + CALENDAR.cellW / 2, y + 20, 14, PALETTE.ink, 'center', day === state.day);
      }
    }
    text('Spring 1–7 · Summer 8–14', right.x + 8, CALENDAR.y + 4 * (CALENDAR.cellH + CALENDAR.gap) + 14, 11, PALETTE.muted, 'left');
    text('Autumn 15–21 · Winter 22–28', right.x + 8, CALENDAR.y + 4 * (CALENDAR.cellH + CALENDAR.gap) + 28, 11, PALETTE.muted, 'left');
  }

  function drawMarket(state) {
    const right = LAYOUT.right;
    text('MARKET — BUY SEEDS', right.x + 8, 322, 15, PALETTE.muted, 'left', true);
    for (let i = 0; i < CROP_ORDER.length; i += 1) {
      const key = CROP_ORDER[i];
      const crop = CROPS[key];
      const y = MARKET_ROW.y + i * (MARKET_ROW.h + MARKET_ROW.gap);
      text(crop.name, MARKET_ROW.x + 4, y + 16, 14, PALETTE.ink, 'left', true);
      text(`${crop.daysToMature} days · sells ${crop.sell}c`, MARKET_ROW.x + 4, y + 32, 11, PALETTE.muted, 'left');
      const afford = state.coins >= crop.seedPrice;
      context.fillStyle = afford ? '#3f8f3a' : '#c9bda6';
      roundRect(MARKET_ROW.x + 168, y + 4, 88, 28, 8);
      context.fill();
      text(`BUY ${crop.seedPrice}c`, MARKET_ROW.x + 212, y + 23, 13, '#ffffff', 'center', true);
    }
  }

  function drawToolRow(state) {
    const right = LAYOUT.right;
    text('TOOLS', right.x + 8, 600, 15, PALETTE.muted, 'left', true);
    const tools = [
      { tool: 'seed', label: 'Seeds' },
      { tool: 'can', label: 'Water' },
      { tool: 'harvest', label: 'Pick' },
    ];
    for (let i = 0; i < tools.length; i += 1) {
      const x = TOOL_ROW.x + i * (TOOL_ROW.w + TOOL_ROW.gap);
      const selected = state.selectedTool === tools[i].tool;
      context.fillStyle = selected ? '#ffe9a8' : '#f3e8cf';
      roundRect(x, TOOL_ROW.y, TOOL_ROW.w, TOOL_ROW.h, 8);
      context.fill();
      if (selected) {
        context.strokeStyle = '#e8a91c';
        context.lineWidth = 2;
        roundRect(x, TOOL_ROW.y, TOOL_ROW.w, TOOL_ROW.h, 8);
        context.stroke();
      }
      text(tools[i].label, x + TOOL_ROW.w / 2, TOOL_ROW.y + 23, 14, PALETTE.ink, 'center', true);
    }
    text('The can waters. Seeds plant.', right.x + 8, 668, 11, PALETTE.muted, 'left');
    text('The basket picks ripe crops.', right.x + 8, 684, 11, PALETTE.muted, 'left');
    text('Rainy days water every bed for free.', right.x + 8, 700, 11, PALETTE.muted, 'left');
  }

  function drawGarden(state) {
    const garden = LAYOUT.garden;
    const season = SEASONS[state.season];
    context.fillStyle = season.grass;
    roundRect(garden.x - 6, garden.y - 6, garden.w + 12, garden.h + 12, 14);
    context.fill();
    // Decorative flowers along the garden's edge.
    for (let i = 0; i < 8; i += 1) {
      const x = garden.x + 30 + i * 104;
      context.fillStyle = i % 2 ? '#ff8fb3' : '#ffffff';
      context.beginPath();
      context.arc(x, garden.y + garden.h - 2, 4, 0, Math.PI * 2);
      context.fill();
    }
    for (let row = 0; row < BEDS.rows; row += 1) {
      for (let col = 0; col < BEDS.cols; col += 1) {
        const plot = state.plots[row * BEDS.cols + col];
        const rect = plotRect(row, col);
        context.fillStyle = plot.watered ? season.soilWet : season.soil;
        roundRect(rect.x, rect.y, rect.w, rect.h, 10);
        context.fill();
        context.strokeStyle = 'rgba(0,0,0,0.18)';
        context.lineWidth = 1.5;
        for (let furrow = 1; furrow <= 2; furrow += 1) {
          context.beginPath();
          context.moveTo(rect.x + 10, rect.y + (rect.h / 3) * furrow);
          context.lineTo(rect.x + rect.w - 10, rect.y + (rect.h / 3) * furrow);
          context.stroke();
        }
        const hover = state.mouse.inside && plotAtPoint(state.mouse.x, state.mouse.y);
        if (hover && hover.row === row && hover.col === col) {
          context.strokeStyle = '#ffd23e';
          context.lineWidth = 3;
          roundRect(rect.x, rect.y, rect.w, rect.h, 10);
          context.stroke();
        }
        if (plot.crop) {
          const stage = growthStage(plot.growth);
          const cx = rect.x + rect.w / 2;
          const baseY = rect.y + rect.h - 16;
          drawCropPlant(plot.crop, stage, cx, baseY, rect.w * 0.85, state.time, row * 6 + col);
          if (plot.growth >= 1) {
            const pulse = 0.5 + Math.sin(state.time * 3 + row + col) * 0.5;
            context.strokeStyle = `rgba(255, 210, 62, ${0.5 + pulse * 0.5})`;
            context.lineWidth = 3;
            roundRect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, 9);
            context.stroke();
            text('RIPE!', cx, rect.y + 18, 12, '#ffd23e', 'center', true);
          } else if (plot.watered) {
            drawDroplet(rect.x + rect.w - 16, rect.y + 14, 7, true);
          } else {
            drawDroplet(rect.x + rect.w - 16, rect.y + 14, 7, false);
          }
        }
      }
    }
    // Particles: watering drops and harvest sparkles.
    for (const particle of state.particles) {
      const alpha = 1 - particle.age / particle.life;
      context.globalAlpha = alpha;
      if (particle.kind === 'drop') {
        context.fillStyle = '#3fa7d6';
        context.beginPath();
        context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillStyle = '#ffd23e';
        context.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
      }
      context.globalAlpha = 1;
    }
    for (const item of state.floats) {
      const alpha = 1 - item.age / item.life;
      context.globalAlpha = alpha;
      text(item.text, item.x, item.y, 18, item.color, 'center', true);
      context.globalAlpha = 1;
    }
  }

  function drawHint(state) {
    const hover = state.mouse.inside ? plotAtPoint(state.mouse.x, state.mouse.y) : null;
    if (!hover) return;
    const plot = state.plots[hover.row * BEDS.cols + hover.col];
    let hint = '';
    if (!plot.crop) {
      hint = state.seeds[state.selectedCrop] > 0
        ? `Click to plant ${CROPS[state.selectedCrop].name}`
        : `No ${CROPS[state.selectedCrop].name} seeds — buy some at the market`;
    } else if (plot.growth >= 1) {
      hint = `Click to harvest ${CROPS[plot.crop].name} (+${CROPS[plot.crop].sell}c)`;
    } else if (!plot.watered) {
      hint = `Click to water the ${CROPS[plot.crop].name}`;
    } else {
      hint = `${CROPS[plot.crop].name} is watered and growing`;
    }
    const rect = plotRect(hover.row, hover.col);
    context.fillStyle = 'rgba(58, 44, 26, 0.9)';
    const width = 16 + hint.length * 7.4;
    // Row 0 has no room above it (the top bar), so its hint hangs below the plot.
    const hintY = hover.row === 0 ? rect.y + rect.h + 6 : rect.y - 30;
    roundRect(rect.x + rect.w / 2 - width / 2, hintY, width, 24, 8);
    context.fill();
    text(hint, rect.x + rect.w / 2, hintY + 17, 13, '#fff8e7', 'center');
  }

  function drawCursor(state) {
    if (!state.mouse.inside) return;
    const { x, y } = state.mouse;
    if (state.selectedTool === 'can') drawWateringCan(x + 8, y - 6, 1);
    else if (state.selectedTool === 'seed') drawSeedPacket(x + 4, y - 4, 1, state.selectedCrop);
    else drawBasketCursor(x + 4, y - 4, 1);
  }

  function drawOverlayPanel(title, lines, prompt) {
    context.fillStyle = 'rgba(58, 44, 26, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const width = 620;
    const height = 150 + lines.length * 34 + 70;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    panel(x, y, width, height);
    text(title, FIELD.width / 2, y + 72, 44, PALETTE.ink, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 128 + i * 34, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 32, 20, '#c07f10', 'center', true);
  }

  function gradeFor(earned) {
    if (earned >= 400) return 'S — Master Gardener';
    if (earned >= 250) return 'A — Fine Gardener';
    if (earned >= 150) return 'B — Growing Gardener';
    if (earned >= 60) return 'C — Sprouting Gardener';
    return 'D — Keep Digging';
  }

  /** Paint one frame: sky, garden, panels, then the overlay for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#2c2118';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawGarden(state);
    panel(LAYOUT.left.x, LAYOUT.left.y, LAYOUT.left.w, LAYOUT.left.h);
    panel(LAYOUT.right.x, LAYOUT.right.y, LAYOUT.right.w, LAYOUT.right.h);
    drawTopBar(state);
    drawSeedPouch(state);
    drawSeasonCalendar(state);
    drawMarket(state);
    drawToolRow(state);
    drawHint(state);
    if (screen === SCREEN_PLAY) {
      drawCursor(state);
      return;
    }
    if (screen === SCREEN_TITLE) {
      const lines = [
        'Plant seeds, water them, and harvest ripe crops.',
        'Sell the harvest, buy more seeds, and mind the seasons:',
        'each crop grows half again as fast in its own season.',
        `Best year so far: ${best} coins earned.`,
      ];
      drawOverlayPanel('VERDANT ACRES', lines, 'Press Space or click to start gardening');
      return;
    }
    if (screen === SCREEN_PAUSED) {
      drawOverlayPanel('Paused', ['The garden will wait for you.'], 'Press P or click to carry on');
      return;
    }
    if (screen === SCREEN_DAY) {
      const summary = state.lastSummary || { day: state.day, planted: 0, watered: 0, harvested: 0, earned: 0 };
      const season = SEASONS[summary.season || 0];
      const lines = [
        `Day ${summary.day} · ${season.name} is done — the sun has set.`,
        `Planted ${summary.planted} · Watered ${summary.watered} · Harvested ${summary.harvested}`,
        `Coins earned today: ${summary.earned}  ·  Purse: ${state.coins} coin${state.coins === 1 ? '' : 's'}`,
        state.weather === 'rain' ? 'Tomorrow brings rain — every bed is watered free.' : `Tomorrow: ${WEATHER[state.weather].name.toLowerCase()} skies.`,
      ];
      drawOverlayPanel(`Day ${summary.day} — Done`, lines, 'Press Space for the next day');
      return;
    }
    if (screen === SCREEN_OVER) {
      const lines = [
        `A full year in the garden: ${state.harvestedTotal} crops harvested,`,
        `${state.plantedTotal} seeds planted, ${state.wateredTotal} waterings poured.`,
        `Total earned: ${state.earnedTotal} coins  ·  Grade: ${gradeFor(state.earnedTotal)}`,
        `Best year so far: ${best} coins.`,
      ];
      drawOverlayPanel('The Year Is Done', lines, 'Press Space or click to plant a new year');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
