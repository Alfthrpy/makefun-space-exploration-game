// Staged screenshot scenes (?shot=title|play|discovery|map). Each one sets the real game
// to a fixed, seeded state and renders it once — the frame is what a real playthrough
// looks like at that moment, and the same seed always gives the same frame.
import { createWorld, planetPosition, addLog } from './world.js';
import { createShip } from './ship.js';
import { createScan } from './scan.js';

function baseGame(game, seed) {
  game.world = createWorld(seed);
  game.ship = createShip(game.world);
  game.scan = createScan();
  game.score = 0;
  game.timeLeft = 360;
  game.paused = false;
  game.mapOpen = false;
  game.shopOpen = false;
  game.shopMessage = '';
  game.screen = 'play';
}

function surveyPlanet(game, index, withCargo) {
  const planet = game.world.planets[index];
  planet.scanned = true;
  game.score += planet.scanValue;
  game.ship.credits += planet.scanValue;
  if (withCargo) game.ship.cargo[planet.resource] += planet.resourceAmount;
  addLog(game.world, `Surveyed ${planet.name} (${planet.label}) +${planet.scanValue} pts`);
}

export function stageShot(name, game, seed) {
  baseGame(game, seed);
  const ship = game.ship;
  const world = game.world;
  if (name === 'title') {
    game.screen = 'title';
    ship.x = world.station.x + 120;
    ship.y = world.station.y + 60;
    ship.angle = -0.6;
    return;
  }
  if (name === 'map') {
    game.mapOpen = true;
    game.timeLeft = 150;
    ship.x = 2100;
    ship.y = 1500;
    ship.vx = 40;
    ship.vy = -20;
    ship.fuel = 55;
    surveyPlanet(game, 0, true);
    surveyPlanet(game, 2, true);
    surveyPlanet(game, 4, false);
    return;
  }
  if (name === 'discovery') {
    game.timeLeft = 210;
    const planet = world.planets[2];
    const pos = planetPosition(planet, world.time);
    ship.x = pos.x - planet.size - 190;
    ship.y = pos.y + 60;
    ship.angle = 0.2;
    ship.vx = 30;
    ship.vy = 0;
    ship.fuel = 68;
    surveyPlanet(game, 0, true);
    surveyPlanet(game, 1, false);
    game.scan.target = planet;
    game.scan.progress = 0.72;
    addLog(world, 'Scan lock on Orro — hold steady');
    return;
  }
  // play: mid-flight toward an unscanned world, one survey already in the log.
  game.timeLeft = 275;
  const planet = world.planets[1];
  const pos = planetPosition(planet, world.time);
  ship.x = pos.x - 380;
  ship.y = pos.y - 140;
  const dx = pos.x - ship.x;
  const dy = pos.y - ship.y;
  const d = Math.hypot(dx, dy) || 1;
  ship.vx = (dx / d) * 200;
  ship.vy = (dy / d) * 200;
  ship.angle = Math.atan2(dy, dx);
  ship.fuel = 72;
  ship.thrusting = true;
  surveyPlanet(game, 0, true);
}
