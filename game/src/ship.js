// The survey ship: Newtonian thrust and drift, fuel as the route decision, hull damage
// from rocks, planets and the star, and a solar scoop that slowly refills the tank near
// the star — so running dry is a setback, never a dead end.
import { SHIP, WORLD } from './config.js';
import { gravityAt, planetPosition, spawnParticles } from './world.js';

export function createShip(world) {
  return {
    x: world.station.x + 90,
    y: world.station.y + 40,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: SHIP.radius,
    fuel: SHIP.fuelCap,
    hull: SHIP.hull,
    credits: 0,
    cargo: { he3: 0, mineral: 0, artifact: 0 },
    upgrades: { tank: 0, scanner: 0, shield: 0, cargo: 0 },
    thrusting: false,
    braking: false,
    damageCooldown: 0,
    scoopNotified: false,
    shake: 0,
  };
}

export function fuelCap(ship) {
  return SHIP.fuelCap + 60 * ship.upgrades.tank;
}

export function damage(ship, amount, world) {
  if (ship.damageCooldown > 0 || ship.hull <= 0) return 0;
  const taken = ship.upgrades.shield > 0 ? amount / 2 : amount;
  ship.hull = Math.max(0, ship.hull - taken);
  ship.damageCooldown = 0.4;
  ship.shake = Math.min(10, ship.shake + 6);
  spawnParticles(world, ship.x, ship.y, 10, '#ff9d5c', 140);
  return taken;
}

export function nearStation(world, ship) {
  return Math.hypot(ship.x - world.station.x, ship.y - world.station.y) < world.station.r + 70;
}

export function updateShip(ship, input, world, dt) {
  ship.damageCooldown = Math.max(0, ship.damageCooldown - dt);
  ship.shake = Math.max(0, ship.shake - 30 * dt);
  ship.thrusting = false;
  ship.braking = false;
  if (ship.hull <= 0) return;

  if (input.rotate !== 0) ship.angle += input.rotate * SHIP.turn * dt;
  if (input.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    ship.thrusting = true;
    const bx = ship.x - Math.cos(ship.angle) * 16;
    const by = ship.y - Math.sin(ship.angle) * 16;
    world.particles.push({
      x: bx, y: by,
      vx: -Math.cos(ship.angle) * 120 + (Math.random() - 0.5) * 40,
      vy: -Math.sin(ship.angle) * 120 + (Math.random() - 0.5) * 40,
      life: 0.35, max: 0.35, color: Math.random() < 0.5 ? '#ffb347' : '#ff7b2f', size: 2,
    });
  }
  if (input.brake) {
    const damp = Math.max(0, 1 - 2.4 * dt);
    ship.vx *= damp;
    ship.vy *= damp;
    if (ship.fuel > 0) ship.fuel = Math.max(0, ship.fuel - SHIP.brakeBurn * dt);
    ship.braking = true;
  }
  const g = gravityAt(world, ship.x, ship.y);
  ship.vx += g.ax * dt;
  ship.vy += g.ay * dt;
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Sector edge: a soft bounce, with a bruise if you hit it fast.
  if (ship.x < 40) { ship.x = 40; if (ship.vx < -120) damage(ship, 4, world); ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.size - 40) { ship.x = WORLD.size - 40; if (ship.vx > 120) damage(ship, 4, world); ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; if (ship.vy < -120) damage(ship, 4, world); ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.size - 40) { ship.y = WORLD.size - 40; if (ship.vy > 120) damage(ship, 4, world); ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Solar scoop: slow free fuel close to the star.
  const dStar = Math.hypot(ship.x - world.star.x, ship.y - world.star.y);
  if (dStar < world.star.r + 280) {
    ship.fuel = Math.min(fuelCap(ship), ship.fuel + 4 * dt);
    if (!ship.scoopNotified) {
      ship.scoopNotified = true;
    }
  } else {
    ship.scoopNotified = false;
  }
  if (dStar < world.star.r + ship.radius) {
    damage(ship, 25 * dt * 10, world);
    const push = 320;
    ship.vx += ((ship.x - world.star.x) / (dStar || 1)) * push * dt;
    ship.vy += ((ship.y - world.star.y) / (dStar || 1)) * push * dt;
  }

  // Planets: bounce off, bruised if fast.
  for (const planet of world.planets) {
    const pos = planetPosition(planet, world.time);
    const dx = ship.x - pos.x;
    const dy = ship.y - pos.y;
    const d = Math.hypot(dx, dy);
    const min = planet.size + ship.radius;
    if (d < min && d > 0) {
      const nx = dx / d;
      const ny = dy / d;
      ship.x = pos.x + nx * min;
      ship.y = pos.y + ny * min;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        if (into < -140) damage(ship, 6, world);
        ship.vx -= 1.6 * into * nx;
        ship.vy -= 1.6 * into * ny;
      }
    }
  }

  // Asteroids: a hit knocks the rock and the ship, and costs hull.
  for (const field of world.fields) {
    for (const rock of field.rocks) {
      const dx = ship.x - rock.x;
      const dy = ship.y - rock.y;
      const d = Math.hypot(dx, dy);
      const min = rock.r + ship.radius;
      if (d < min && d > 0) {
        const nx = dx / d;
        const ny = dy / d;
        ship.x = rock.x + nx * min;
        ship.y = rock.y + ny * min;
        const into = ship.vx * nx + ship.vy * ny;
        if (into < 0) {
          if (into < -60) damage(ship, 6, world);
          ship.vx -= 1.5 * into * nx;
          ship.vy -= 1.5 * into * ny;
          rock.vx += nx * 30;
          rock.vy += ny * 30;
        }
      }
    }
  }
}
