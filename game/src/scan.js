// Scanning: hold E near an unscanned planet and the survey fills in. A finished scan
// logs a discovery, pays survey points and credits, and loads the planet's resource
// into the cargo hold when there is room for it.
import { SCAN, RESOURCE_NAME } from './config.js';
import { planetPosition, addLog, spawnRing, spawnParticles } from './world.js';

export function createScan() {
  return { target: null, progress: 0, tick: 0 };
}

export function scanRange(ship) {
  return SCAN.baseRange * (1 + 0.4 * ship.upgrades.scanner);
}

export function scanTime(ship) {
  return SCAN.baseTime / (1 + 0.35 * ship.upgrades.scanner);
}

export function updateScan(scan, world, ship, controls, dt, game) {
  let nearest = null;
  let nearestD = Infinity;
  for (const planet of world.planets) {
    if (planet.scanned) continue;
    const pos = planetPosition(planet, world.time);
    const d = Math.hypot(ship.x - pos.x, ship.y - pos.y) - planet.size;
    if (d < nearestD) {
      nearestD = d;
      nearest = planet;
    }
  }
  const range = scanRange(ship);
  if (nearest && nearestD <= range) {
    scan.target = nearest;
  } else {
    scan.target = null;
  }
  if (scan.target && controls.scan && ship.hull > 0) {
    scan.progress += dt / scanTime(ship);
    scan.tick += dt;
    if (scan.tick > 0.4) {
      scan.tick = 0;
      const pos = planetPosition(scan.target, world.time);
      spawnRing(world, pos.x, pos.y, '#7dd7ff');
    }
    if (scan.progress >= 1) {
      const planet = scan.target;
      planet.scanned = true;
      game.score += planet.scanValue;
      ship.credits += planet.scanValue;
      const used = cargoUsed(ship);
      const cap = cargoCap(ship);
      const room = cap - used;
      const loaded = Math.min(room, planet.resourceAmount);
      ship.cargo[planet.resource] += loaded;
      const pos = planetPosition(planet, world.time);
      spawnParticles(world, pos.x, pos.y, 26, '#7dff9e', 160);
      spawnRing(world, pos.x, pos.y, '#7dff9e');
      addLog(world, `Surveyed ${planet.name} (${planet.label}) +${planet.scanValue} pts` +
        (loaded > 0 ? `, +${loaded} ${RESOURCE_NAME[planet.resource]}` : ', cargo full'));
      game.onDiscovery();
      scan.progress = 0;
      scan.target = null;
    }
  } else {
    scan.progress = Math.max(0, scan.progress - 2 * dt);
    if (!scan.target) scan.progress = 0;
  }
}

export function cargoCap(ship) {
  return 12 + 6 * ship.upgrades.cargo;
}

export function cargoUsed(ship) {
  return ship.cargo.he3 + ship.cargo.mineral + ship.cargo.artifact;
}
