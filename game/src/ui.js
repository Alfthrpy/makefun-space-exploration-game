// Screens, menus and buttons: what the player sees between the stars. This module owns
// layout (where buttons sit) and actions (what a click does); render.js draws them.
import { shopLines } from './economy.js';
import { cargoCap, cargoUsed } from './scan.js';

export function titleButtons(w, h) {
  return [{ id: 'launch', label: 'LAUNCH SURVEY', x: w / 2 - 130, y: h * 0.62, w: 260, h: 52 }];
}

export function overButtons(w, h) {
  return [{ id: 'again', label: 'FLY AGAIN  (R)', x: w / 2 - 130, y: h * 0.68, w: 260, h: 52 }];
}

export function shopButtons(w, h) {
  const panelW = 520;
  const panelH = 380;
  const x0 = (w - panelW) / 2;
  const y0 = (h - panelH) / 2;
  return { x0, y0, panelW, panelH };
}

/** Hit-test a click against the current screen's buttons. Returns an action id or null. */
export function clickAction(game, x, y) {
  const { w, h } = game.view;
  const inside = (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  if (game.screen === 'title') {
    for (const b of titleButtons(w, h)) if (inside(b)) return b.id;
    return null;
  }
  if (game.screen === 'over') {
    for (const b of overButtons(w, h)) if (inside(b)) return b.id;
    return null;
  }
  if (game.shopOpen) {
    const { x0, y0, panelW, panelH } = shopButtons(w, h);
    const lines = shopLines(game.ship);
    for (let i = 0; i < lines.length; i += 1) {
      const row = { x: x0 + 24, y: y0 + 108 + i * 34, w: panelW - 48, h: 30 };
      if (inside(row)) return `shop:${lines[i].id}`;
    }
    const close = { x: x0 + panelW - 44, y: y0 + 12, w: 32, h: 28 };
    if (inside(close)) return 'shop:close';
    return 'shop:none';
  }
  return null;
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function hudSummary(game) {
  const ship = game.ship;
  return {
    fuel: ship.fuel,
    fuelCap: ship.fuelCapValue,
    hull: ship.hull,
    credits: ship.credits,
    cargo: `${cargoUsed(ship)}/${cargoCap(ship)}`,
    score: game.score,
    timeLeft: game.timeLeft,
  };
}
