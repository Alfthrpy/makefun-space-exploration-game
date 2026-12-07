// Void Cartographer — boot, fixed-step loop, screens and the rules that tie them
// together. The game is a survey run: chart the sector's six worlds before the sol
// timer runs out. Fuel makes every route a decision; the station sells it back.
import { TIMER_SECONDS, TARGET_SCORE } from './config.js';
import { createWorld, updateWorld, addLog } from './world.js';
import { createShip, updateShip, nearStation, fuelCap } from './ship.js';
import { createInput, attachInput, readControls, wasPressed, endFrame } from './input.js';
import { createScan, updateScan } from './scan.js';
import { buyFuel, buyRepair, buyUpgrade, sellCargo, shopLines } from './economy.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { clickAction } from './ui.js';
import {
  unlockAudio, setMuted, isMuted, setThrust,
  chime, blip, buySound, errorSound, scanTick,
} from './audio.js';

const STEP = 1 / 60;

function loadBest() {
  try {
    return Number(window.localStorage.getItem('void-cartographer-best') || 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    window.localStorage.setItem('void-cartographer-best', String(score));
  } catch {
    // Best score is a nicety; a blocked store never breaks the game.
  }
}

function newRun(game, seed) {
  game.world = createWorld(seed);
  game.ship = createShip(game.world);
  game.scan = createScan();
  game.score = 0;
  game.timeLeft = TIMER_SECONDS;
  game.paused = false;
  game.mapOpen = false;
  game.shopOpen = false;
  game.shopMessage = '';
  game.screen = 'play';
  game.won = false;
  game.overReason = '';
  addLog(game.world, 'Survey run started — chart all six worlds');
  addLog(game.world, 'Helix Station sells fuel, repairs and upgrades');
}

function endRun(game, won, reason) {
  game.screen = 'over';
  game.won = won;
  game.overReason = reason;
  game.shopOpen = false;
  game.mapOpen = false;
  setThrust(false);
  if (won && game.score > game.best) {
    game.best = game.score;
    saveBest(game.best);
  }
  if (won) chime();
}

function handleShopAction(game, id) {
  const ship = game.ship;
  let result = null;
  if (id === 'fuel') result = buyFuel(ship);
  else if (id === 'repair') result = buyRepair(ship);
  else if (id === 'sell') {
    const earned = sellCargo(ship);
    result = earned > 0
      ? { ok: true, why: `Sold cargo for ${earned} cr` }
      : { ok: false, why: 'Cargo hold is empty' };
  } else if (id === 'close') {
    game.shopOpen = false;
    blip();
    return;
  } else {
    result = buyUpgrade(ship, id);
  }
  if (result) {
    game.shopMessage = result.why;
    if (result.ok) buySound();
    else errorSound();
  }
}

function update(game, dt, input) {
  const ship = game.ship;
  const controls = readControls(input);
  if (wasPressed(input, 'pause')) game.paused = !game.paused;
  if (wasPressed(input, 'mute')) {
    setMuted(!isMuted());
    addLog(game.world, isMuted() ? 'Sound muted' : 'Sound on');
  }
  if (game.paused) {
    setThrust(false);
    return;
  }
  if (wasPressed(input, 'map')) {
    game.mapOpen = !game.mapOpen;
    game.shopOpen = false;
    blip();
  }
  if (game.mapOpen) {
    setThrust(false);
    return;
  }
  if (game.shopOpen) {
    setThrust(false);
    for (const line of shopLines(ship)) {
      if (wasPressed(input, `slot${line.key}`)) handleShopAction(game, line.id);
    }
    if (wasPressed(input, 'dock') || wasPressed(input, 'pause')) game.shopOpen = false;
    return;
  }
  if (wasPressed(input, 'dock') && nearStation(game.world, ship)) {
    game.shopOpen = true;
    game.shopMessage = '';
    blip();
    setThrust(false);
    return;
  }
  updateShip(ship, controls, game.world, dt);
  setThrust(ship.thrusting);
  updateWorld(game.world, dt, ship);
  updateScan(game.scan, game.world, ship, controls, dt, game);
  if (game.scan.target && controls.scan) {
    if (Math.random() < dt * 3) scanTick();
  }
  if (ship.hull <= 0) {
    endRun(game, false, 'Hull destroyed');
    return;
  }
  game.timeLeft -= dt;
  if (game.score >= TARGET_SCORE) {
    endRun(game, true, 'Sector charted');
    return;
  }
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    endRun(game, game.score >= TARGET_SCORE, 'Timer ran out');
  }
}

function handleClick(game, input) {
  const clicks = input.clicks.splice(0, input.clicks.length);
  for (const click of clicks) {
    unlockAudio();
    const action = clickAction(game, click.x, click.y);
    if (action === 'launch') {
      newRun(game, (Math.random() * 1e9) | 0);
      blip();
    } else if (action === 'again') {
      newRun(game, (Math.random() * 1e9) | 0);
      blip();
    } else if (action && action.startsWith('shop:')) {
      handleShopAction(game, action.slice(5));
    }
  }
}

function resize(game, canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  game.view = { w, h, dpr };
}

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const seedParam = Number(params.get('seed') || 7);
  const seed = Number.isFinite(seedParam) ? seedParam : 7;
  const game = {
    view: { w: window.innerWidth, h: window.innerHeight, dpr: 1 },
    world: createWorld(seed),
    ship: null,
    scan: createScan(),
    screen: 'title',
    paused: false,
    mapOpen: false,
    shopOpen: false,
    shopMessage: '',
    score: 0,
    timeLeft: TIMER_SECONDS,
    won: false,
    overReason: '',
    best: loadBest(),
    seed,
    onDiscovery() {
      chime();
    },
  };
  game.ship = createShip(game.world);
  game.ship.fuelCapValue = fuelCap(game.ship);
  // Debug handle for automated playtests (read-only inspection of live state).
  window.__game = game;
  const input = createInput();
  attachInput(input, canvas);
  resize(game, canvas);
  window.addEventListener('resize', () => resize(game, canvas));
  window.addEventListener('keydown', () => unlockAudio(), { once: true });
  window.addEventListener('mousedown', () => unlockAudio(), { once: true });

  const shot = params.get('shot');
  if (shot) {
    stageShot(shot, game, seed);
    game.ship.fuelCapValue = fuelCap(game.ship);
    render(ctx, game);
    window.__shotReady = true;
    return;
  }

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    handleClick(game, input);
    let guard = 0;
    while (acc >= STEP && guard < 5) {
      if (game.screen === 'title') {
        if (wasPressed(input, 'confirm')) {
          newRun(game, (Math.random() * 1e9) | 0);
          blip();
        }
        // The title drifts: the world keeps turning behind it.
        updateWorld(game.world, STEP, game.ship);
      } else if (game.screen === 'play') {
        update(game, STEP, input);
      } else if (game.screen === 'over') {
        if (wasPressed(input, 'restart') || wasPressed(input, 'confirm')) {
          newRun(game, (Math.random() * 1e9) | 0);
          blip();
        }
        updateWorld(game.world, STEP, game.ship);
      }
      game.ship.fuelCapValue = fuelCap(game.ship);
      // A press belongs to exactly one step: consume it here, so a frame that runs
      // two steps cannot open the shop with a key and close it with the same one.
      endFrame(input);
      acc -= STEP;
      guard += 1;
    }
    if (guard === 5) acc = 0;
    render(ctx, game);
  }
  requestAnimationFrame(frame);
}

boot();
