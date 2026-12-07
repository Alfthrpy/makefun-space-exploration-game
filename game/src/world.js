// The sector: one star, one station, six orbiting planets, three asteroid fields, and a
// solar-flare cycle. Everything is placed from the seed, so the same seed always builds
// the same sector.
import { WORLD, PLANET_NAMES, PLANET_TYPES } from './config.js';
import { mulberry32, range, shuffle } from './random.js';

const PLANET_ORBITS = [520, 780, 1050, 1300, 1620, 1900];
const PLANET_SIZES = { gas: 88, ocean: 58, desert: 52, volcanic: 46, ice: 50, rocky: 42 };
const RESOURCE_BY_TYPE = {
  desert: 'mineral', ocean: 'he3', volcanic: 'mineral',
  ice: 'he3', gas: 'he3', rocky: 'artifact',
};

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const types = shuffle(rng, ['desert', 'ocean', 'volcanic', 'ice', 'gas', 'rocky']);
  const planets = PLANET_ORBITS.map((orbitR, i) => {
    const type = types[i];
    const angle = rng() * Math.PI * 2;
    // Kepler-flavoured: wider orbits are slower.
    const period = 240 * Math.pow(orbitR / 520, 1.5);
    const size = PLANET_SIZES[type];
    const resource = RESOURCE_BY_TYPE[type];
    return {
      id: i,
      name: PLANET_NAMES[i],
      type,
      label: PLANET_TYPES[type].label,
      colors: PLANET_TYPES[type].colors,
      orbitR,
      angle,
      orbitSpeed: (Math.PI * 2) / period,
      size,
      scanValue: type === 'gas' ? 30 : 15 + Math.floor(rng() * 11),
      resource,
      resourceAmount: resource === 'artifact' ? 1 : 2 + Math.floor(rng() * 3),
      scanned: false,
      // Seeded surface detail, drawn by render.js.
      craters: Array.from({ length: 9 }, () => ({
        a: rng() * Math.PI * 2, d: rng() * 0.62, r: 0.08 + rng() * 0.16,
      })),
      bands: Array.from({ length: 5 }, () => ({ y: -0.7 + rng() * 1.4, w: 0.1 + rng() * 0.22 })),
    };
  });
  const station = { x: 1350, y: 1450, r: 34 };
  const fields = [];
  for (let f = 0; f < 3; f += 1) {
    const cx = range(rng, 500, WORLD.size - 500);
    const cy = range(rng, 500, WORLD.size - 500);
    // Keep the fields clear of the station and the spawn lane.
    if (Math.hypot(cx - station.x, cy - station.y) < 500) continue;
    const rocks = [];
    for (let i = 0; i < 24; i += 1) {
      rocks.push({
        x: cx + range(rng, -260, 260),
        y: cy + range(rng, -260, 260),
        vx: range(rng, -6, 6),
        vy: range(rng, -6, 6),
        r: range(rng, 8, 22),
        rot: rng() * Math.PI * 2,
        spin: range(rng, -0.2, 0.2),
        verts: Array.from({ length: 8 }, () => 0.7 + rng() * 0.6),
      });
    }
    fields.push({ x: cx, y: cy, rocks });
  }
  return {
    seed,
    star: { x: WORLD.starX, y: WORLD.starY, r: WORLD.starR },
    station,
    planets,
    fields,
    // Starfield and nebulae, fixed per seed.
    stars: Array.from({ length: 420 }, () => ({
      x: rng() * WORLD.size, y: rng() * WORLD.size,
      s: 0.5 + rng() * 1.6, layer: Math.floor(rng() * 3),
    })),
    nebulae: Array.from({ length: 6 }, () => ({
      x: rng() * WORLD.size, y: rng() * WORLD.size,
      r: range(rng, 300, 700), hue: pickHue(rng),
    })),
    flare: { phase: 'calm', t: 0, next: 38 },
    log: [],
    time: 0,
    particles: [],
  };
}

function pickHue(rng) {
  const hues = ['200, 80, 160', '80, 140, 220', '160, 90, 200', '220, 120, 80'];
  return hues[Math.floor(rng() * hues.length)];
}

export function planetPosition(planet, time) {
  const a = planet.angle + planet.orbitSpeed * time;
  return {
    x: WORLD.starX + Math.cos(a) * planet.orbitR,
    y: WORLD.starY + Math.sin(a) * planet.orbitR,
  };
}

export function addLog(world, text) {
  world.log.push({ t: world.time, text });
  if (world.log.length > 40) world.log.shift();
}

export function spawnParticles(world, x, y, count, color, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * speed;
    world.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.5 + Math.random() * 0.5, max: 1, color, size: 1 + Math.random() * 2.5,
    });
  }
}

export function spawnRing(world, x, y, color) {
  world.particles.push({ x, y, vx: 0, vy: 0, life: 0.9, max: 0.9, color, size: 6, ring: true });
}

/** Gravity at a point: the star pulls hard, the gas giant a little. Returns acceleration. */
export function gravityAt(world, x, y) {
  let ax = 0;
  let ay = 0;
  const pull = (cx, cy, strength, minD) => {
    const dx = cx - x;
    const dy = cy - y;
    const d2 = dx * dx + dy * dy;
    const d = Math.sqrt(d2) || 1;
    if (d < minD) return;
    const a = Math.min(strength / d2, 90);
    ax += (dx / d) * a;
    ay += (dy / d) * a;
  };
  pull(world.star.x, world.star.y, 4200000, world.star.r + 40);
  const gas = world.planets.find((p) => p.type === 'gas');
  if (gas) {
    const pos = planetPosition(gas, world.time);
    pull(pos.x, pos.y, 260000, gas.size + 30);
  }
  return { ax, ay };
}

export function updateWorld(world, dt, ship) {
  world.time += dt;
  const flare = world.flare;
  if (flare.phase === 'calm') {
    flare.t += dt;
    if (flare.t >= flare.next) {
      flare.phase = 'warn';
      flare.t = 0;
      addLog(world, 'WARNING: solar flare building — keep clear of the star');
    }
  } else if (flare.phase === 'warn') {
    flare.t += dt;
    if (flare.t >= 4) {
      flare.phase = 'flare';
      flare.t = 0;
    }
  } else {
    flare.t += dt;
    const dStar = Math.hypot(ship.x - world.star.x, ship.y - world.star.y);
    if (dStar < 1500 && ship.hull > 0) {
      const rate = ship.upgrades.shield > 0 ? 3 : 6;
      ship.hull = Math.max(0, ship.hull - rate * dt);
      if (Math.random() < dt * 2) {
        spawnParticles(world, ship.x, ship.y, 2, '#ffb347', 60);
      }
    }
    if (flare.t >= 8) {
      flare.phase = 'calm';
      flare.t = 0;
      flare.next = 34 + Math.random() * 14;
    }
  }
  for (const field of world.fields) {
    for (const rock of field.rocks) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.spin * dt;
      if (rock.x < 60 || rock.x > WORLD.size - 60) rock.vx *= -1;
      if (rock.y < 60 || rock.y > WORLD.size - 60) rock.vy *= -1;
    }
  }
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.ring) p.size += 260 * dt;
  }
}
