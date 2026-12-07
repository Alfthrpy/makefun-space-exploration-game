// Every pixel of Void Cartographer: parallax starfield, nebulae, the star and its
// planets, the station, the ship, particles, and every screen (title, HUD, sector map,
// shop, pause, survey report). One render path serves both live play and the staged
// screenshot scenes.
import { WORLD, COLORS, TARGET_SCORE } from './config.js';
import { planetPosition } from './world.js';
import { fuelCap } from './ship.js';
import { shopLines, cargoSummary } from './economy.js';
import { formatTime, titleButtons, overButtons, shopButtons } from './ui.js';

const FONT_UI = '"Segoe UI", system-ui, sans-serif';
const FONT_MONO = 'ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace';

function cameraOf(game) {
  const { w, h } = game.view;
  const pad = 160;
  let x = game.ship.x - w / 2;
  let y = game.ship.y - h / 2;
  // On the title screen the ship sits below the text block, not behind it.
  if (game.screen === 'title') y -= 170;
  x = Math.max(-pad, Math.min(WORLD.size - w + pad, x));
  y = Math.max(-pad, Math.min(WORLD.size - h + pad, y));
  const s = game.ship.shake;
  if (s > 0.2) {
    x += (Math.random() - 0.5) * s;
    y += (Math.random() - 0.5) * s;
  }
  return { x, y };
}

function drawStarfield(ctx, game, cam) {
  const { w, h } = game.view;
  const world = game.world;
  ctx.fillStyle = COLORS.space;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const n of world.nebulae) {
    const sx = n.x - cam.x;
    const sy = n.y - cam.y;
    if (sx < -n.r || sx > w + n.r || sy < -n.r || sy > h + n.r) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
    g.addColorStop(0, `rgba(${n.hue}, 0.14)`);
    g.addColorStop(1, `rgba(${n.hue}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  for (const star of world.stars) {
    const f = 0.25 + star.layer * 0.35;
    let sx = (star.x - cam.x * f) % (w + 40);
    let sy = (star.y - cam.y * f) % (h + 40);
    if (sx < 0) sx += w + 40;
    if (sy < 0) sy += h + 40;
    ctx.globalAlpha = 0.35 + star.layer * 0.3;
    ctx.fillStyle = '#dfeaff';
    ctx.fillRect(sx - 20, sy - 20, star.s, star.s);
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, game, cam) {
  const { w, h } = game.view;
  const world = game.world;
  const sx = world.star.x - cam.x;
  const sy = world.star.y - cam.y;
  const r = world.star.r;
  if (sx < -r * 3 || sx > w + r * 3 || sy < -r * 3 || sy > h + r * 3) return;
  const flareBoost = world.flare.phase === 'flare' ? 1.5 : world.flare.phase === 'warn' ? 1.2 : 1;
  const glow = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r * 2.6);
  glow.addColorStop(0, `rgba(255, 190, 90, ${0.5 * flareBoost})`);
  glow.addColorStop(0.5, 'rgba(255, 140, 60, 0.16)');
  glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 2.6, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(sx - r * 0.3, sy - r * 0.3, r * 0.1, sx, sy, r);
  body.addColorStop(0, '#fff6d8');
  body.addColorStop(0.55, '#ffcf6e');
  body.addColorStop(1, '#ff7a2f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 200, 120, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sx, sy, r + 26, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPlanet(ctx, game, cam, planet) {
  const { w, h } = game.view;
  const world = game.world;
  const pos = planetPosition(planet, world.time);
  const sx = pos.x - cam.x;
  const sy = pos.y - cam.y;
  const r = planet.size;
  if (sx < -r * 2 || sx > w + r * 2 || sy < -r * 2 || sy > h + r * 2) return;
  const lx = world.star.x - pos.x;
  const ly = world.star.y - pos.y;
  const ll = Math.hypot(lx, ly) || 1;
  const body = ctx.createRadialGradient(
    sx + (lx / ll) * r * 0.35, sy + (ly / ll) * r * 0.35, r * 0.1,
    sx, sy, r,
  );
  body.addColorStop(0, planet.colors[0]);
  body.addColorStop(1, planet.colors[1]);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.clip();
  if (planet.type === 'gas') {
    for (const band of planet.bands) {
      ctx.fillStyle = `rgba(255, 240, 200, ${0.10 + band.w * 0.25})`;
      ctx.fillRect(sx - r, sy + band.y * r - band.w * r * 0.5, r * 2, band.w * r);
    }
    ctx.strokeStyle = 'rgba(230, 200, 140, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 1.7, r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    for (const c of planet.craters) {
      const cx = sx + Math.cos(c.a) * c.d * r;
      const cy = sy + Math.sin(c.a) * c.d * r;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.arc(cx, cy, c.r * r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (planet.type === 'volcanic') {
      ctx.strokeStyle = 'rgba(255, 110, 40, 0.75)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.moveTo(sx - r * 0.6 + i * r * 0.35, sy - r * 0.5);
        ctx.lineTo(sx - r * 0.4 + i * r * 0.3, sy + r * 0.6);
        ctx.stroke();
      }
    }
    if (planet.type === 'ice') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.beginPath();
      ctx.arc(sx, sy - r * 0.82, r * 0.5, 0, Math.PI);
      ctx.fill();
    }
  }
  // Night side.
  const shade = ctx.createRadialGradient(
    sx - (lx / ll) * r * 0.5, sy - (ly / ll) * r * 0.5, r * 0.4,
    sx, sy, r * 1.15,
  );
  shade.addColorStop(0, 'rgba(0, 0, 10, 0)');
  shade.addColorStop(1, 'rgba(0, 0, 10, 0.45)');
  ctx.fillStyle = shade;
  ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  ctx.restore();
  ctx.strokeStyle = planet.scanned ? 'rgba(125, 255, 158, 0.55)' : 'rgba(160, 200, 240, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sx, sy, r + 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = planet.scanned ? '#7dff9e' : '#cfe8ff';
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${planet.name}${planet.scanned ? ' ✓' : ''}`, sx, sy - r - 10);
}

function drawStation(ctx, game, cam) {
  const { w, h } = game.view;
  const st = game.world.station;
  const sx = st.x - cam.x;
  const sy = st.y - cam.y;
  if (sx < -120 || sx > w + 120 || sy < -120 || sy > h + 120) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(game.world.time * 0.25);
  ctx.strokeStyle = '#9fc4e8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, st.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#4a6f92';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(Math.cos((i * Math.PI) / 2) * 10, Math.sin((i * Math.PI) / 2) * 10);
    ctx.lineTo(Math.cos((i * Math.PI) / 2) * st.r, Math.sin((i * Math.PI) / 2) * st.r);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#d7e9f7';
  ctx.beginPath();
  ctx.arc(sx, sy, 9, 0, Math.PI * 2);
  ctx.fill();
  const blink = 0.5 + 0.5 * Math.sin(game.world.time * 4);
  ctx.fillStyle = `rgba(255, 209, 102, ${0.4 + blink * 0.6})`;
  ctx.beginPath();
  ctx.arc(sx, sy - st.r - 6, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfe8ff';
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('HELIX STATION', sx, sy + st.r + 18);
}

function drawAsteroids(ctx, game, cam) {
  const { w, h } = game.view;
  ctx.fillStyle = '#8d7d6b';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.lineWidth = 1;
  for (const field of game.world.fields) {
    for (const rock of field.rocks) {
      const sx = rock.x - cam.x;
      const sy = rock.y - cam.y;
      if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) continue;
      ctx.beginPath();
      for (let i = 0; i < rock.verts.length; i += 1) {
        const a = rock.rot + (i / rock.verts.length) * Math.PI * 2;
        const rr = rock.r * rock.verts[i];
        const px = sx + Math.cos(a) * rr;
        const py = sy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
}

function drawShip(ctx, game, cam) {
  const ship = game.ship;
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;
  const { w, h } = game.view;
  if (sx < -60 || sx > w + 60 || sy < -60 || sy > h + 60) return;
  ctx.save();
  ctx.translate(sx, sy);
  if (ship.upgrades.shield > 0) {
    ctx.strokeStyle = `rgba(110, 190, 255, ${0.22 + 0.1 * Math.sin(game.world.time * 3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    // Deterministic flicker: a function of world time, so a staged screenshot of the
    // same seed always shows the same flame, while live play still flickers.
    const flick = 14 + 10 * (0.5 + 0.5 * Math.sin(game.world.time * 13 + 1.7));
    const flame = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 210, 110, 0.95)');
    flame.addColorStop(1, 'rgba(255, 90, 30, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-13 - flick, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#dfe9f2';
  ctx.strokeStyle = '#5a7288';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-14, -4);
  ctx.lineTo(-11, 0);
  ctx.lineTo(-14, 4);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7dd7ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9fc4e8';
  ctx.beginPath();
  ctx.moveTo(-6, -8);
  ctx.lineTo(-16, -14);
  ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, game, cam) {
  for (const p of game.world.particles) {
    const sx = p.x - cam.x;
    const sy = p.y - cam.y;
    const a = Math.max(0, p.life / p.max);
    if (p.ring) {
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = a * 0.8;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawScanVisuals(ctx, game, cam) {
  const scan = game.scan;
  if (!scan.target) return;
  const pos = planetPosition(scan.target, game.world.time);
  const sx = pos.x - cam.x;
  const sy = pos.y - cam.y;
  const r = scan.target.size + 16;
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = 'rgba(125, 215, 255, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#7dff9e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(sx, sy, r, -Math.PI / 2, -Math.PI / 2 + scan.progress * Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(125, 215, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(game.ship.x - cam.x, game.ship.y - cam.y);
  ctx.lineTo(sx, sy);
  ctx.stroke();
  ctx.fillStyle = '#bfe9ff';
  ctx.font = `600 13px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${Math.floor(scan.progress * 100)}%`, sx, sy + r + 20);
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg || 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function drawHud(ctx, game) {
  const { w, h } = game.view;
  const ship = game.ship;
  const cap = fuelCap(ship);
  ctx.textAlign = 'left';
  ctx.font = `600 13px ${FONT_MONO}`;
  ctx.fillStyle = COLORS.hud;
  ctx.fillText('FUEL', 16, 26);
  bar(ctx, 66, 16, 130, 11, ship.fuel / cap, ship.fuel < 20 ? COLORS.danger : COLORS.accent);
  ctx.fillText(`${Math.ceil(ship.fuel)}/${cap}`, 204, 26);
  ctx.fillText('HULL', 16, 46);
  bar(ctx, 66, 36, 130, 11, ship.hull / 100, ship.hull < 30 ? COLORS.danger : COLORS.ok);
  ctx.fillText(`${Math.ceil(ship.hull)}`, 204, 46);
  ctx.fillText(`◈ ${ship.credits} cr`, 16, 68);
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText(`CARGO ${cargoSummary(ship)}`, 16, 88);
  ctx.fillStyle = COLORS.hud;
  ctx.textAlign = 'center';
  ctx.font = `700 15px ${FONT_MONO}`;
  if (!game.mapOpen) {
    ctx.fillText(`SURVEY ${game.score}/${TARGET_SCORE}`, w / 2, 26);
    bar(ctx, w / 2 - 90, 34, 180, 8, game.score / TARGET_SCORE, COLORS.ok);
    ctx.font = `700 18px ${FONT_MONO}`;
    ctx.fillStyle = game.timeLeft < 60 ? COLORS.danger : COLORS.hud;
    ctx.fillText(`T-${formatTime(game.timeLeft)}`, w / 2, 66);
  }
  const log = game.world.log.slice(-5);
  if (log.length > 0) {
    ctx.fillStyle = 'rgba(3, 6, 13, 0.55)';
    ctx.fillRect(w - 16 - 340, 12, 340, log.length * 18 + 10);
  }
  ctx.textAlign = 'right';
  ctx.font = `12px ${FONT_MONO}`;
  log.forEach((entry, i) => {
    ctx.globalAlpha = 0.45 + (0.55 * (i + 1)) / log.length;
    ctx.fillStyle = COLORS.hud;
    ctx.fillText(entry.text, w - 16, 26 + i * 18);
  });
  ctx.globalAlpha = 1;
  if (!game.mapOpen && !game.shopOpen && !game.paused) {
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = `12px ${FONT_MONO}`;
    ctx.fillText('WASD thrust / turn · S brake · E scan · F dock · M map · P pause', 16, h - 14);
  }
  if (game.world.flare.phase !== 'calm') {
    const warn = game.world.flare.phase === 'warn';
    ctx.textAlign = 'center';
    ctx.font = `700 16px ${FONT_MONO}`;
    ctx.fillStyle = warn ? COLORS.accent : COLORS.danger;
    ctx.globalAlpha = 0.7 + 0.3 * Math.sin(game.world.time * 6);
    ctx.fillText(warn ? '⚠ SOLAR FLARE INCOMING — CLEAR THE STAR ⚠' : '☀ SOLAR FLARE — RADIATION NEAR THE STAR ☀', w / 2, 92);
    ctx.globalAlpha = 1;
  }
  if (ship.fuel < 20 && ship.fuel > 0) {
    ctx.textAlign = 'center';
    ctx.font = `700 13px ${FONT_MONO}`;
    ctx.fillStyle = COLORS.danger;
    ctx.fillText('LOW FUEL — dock at Helix Station or scoop near the star', w / 2, h - 36);
  }
  if (!game.mapOpen) drawMinimap(ctx, game);
}

function drawMinimap(ctx, game) {
  const { w, h } = game.view;
  const size = 150;
  const x0 = w - size - 16;
  const y0 = h - size - 16;
  const s = size / WORLD.size;
  ctx.fillStyle = 'rgb(6, 14, 26)';
  ctx.fillRect(x0, y0, size, size);
  ctx.strokeStyle = COLORS.panelLine;
  ctx.strokeRect(x0 + 0.5, y0 + 0.5, size, size);
  const dot = (wx, wy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x0 + wx * s, y0 + wy * s, r, 0, Math.PI * 2);
    ctx.fill();
  };
  dot(game.world.star.x, game.world.star.y, '#ffcf6e', 5);
  dot(game.world.station.x, game.world.station.y, '#9fc4e8', 3);
  for (const p of game.world.planets) {
    const pos = planetPosition(p, game.world.time);
    dot(pos.x, pos.y, p.scanned ? '#7dff9e' : p.colors[0], 3);
  }
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(x0 + game.ship.x * s, y0 + game.ship.y * s);
  ctx.rotate(game.ship.angle);
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = `10px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR', x0 + 4, y0 + 12);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = COLORS.panelLine;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function button(ctx, b, label, font) {
  ctx.fillStyle = '#123252';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = '#5f9cc9';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w, b.h);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = font || `700 16px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 6);
}

function drawTitle(ctx, game) {
  const { w, h } = game.view;
  ctx.fillStyle = 'rgba(3, 6, 13, 0.8)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf6ff';
  ctx.font = `800 ${Math.min(64, w * 0.07)}px ${FONT_UI}`;
  ctx.fillText('VOID CARTOGRAPHER', w / 2, h * 0.3);
  ctx.fillStyle = COLORS.accent;
  ctx.font = `600 17px ${FONT_MONO}`;
  ctx.fillText('A SURVEY RUN IN THE KETHIS SECTOR', w / 2, h * 0.3 + 36);
  ctx.fillStyle = COLORS.hud;
  ctx.font = `15px ${FONT_MONO}`;
  const lines = [
    'Chart all six worlds before the sol timer runs out.',
    'Thrust costs fuel — fuel is the route decision.',
    'Scan worlds (hold E), haul resources, upgrade at Helix Station.',
    '',
    'WASD / arrows — thrust, brake, turn      E — scan      F — dock',
    'M — sector map      P — pause      U — mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.42 + i * 24));
  for (const b of titleButtons(w, h)) button(ctx, b, b.label);
  if (game.best > 0) {
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = `13px ${FONT_MONO}`;
    ctx.fillText(`Best survey: ${game.best} pts`, w / 2, h * 0.62 + 76);
  }
}

function drawMap(ctx, game) {
  const { w, h } = game.view;
  ctx.fillStyle = 'rgba(3, 6, 13, 0.88)';
  ctx.fillRect(0, 0, w, h);
  const pad = 70;
  const s = Math.min((w - pad * 2) / WORLD.size, (h - pad * 2 - 60) / WORLD.size);
  const ox = (w - WORLD.size * s) / 2;
  const oy = 50 + (h - 60 - WORLD.size * s) / 2;
  const px = (x) => ox + x * s;
  const py = (y) => oy + y * s;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf6ff';
  ctx.font = `700 20px ${FONT_MONO}`;
  ctx.fillText('SECTOR MAP — KETHIS', w / 2, 32);
  ctx.strokeStyle = 'rgba(120, 170, 220, 0.25)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i += 1) {
    ctx.beginPath();
    ctx.arc(px(WORLD.starX), py(WORLD.starY), (WORLD.size / 6) * i * s, 0, Math.PI * 2);
    ctx.stroke();
  }
  const star = game.world.star;
  ctx.fillStyle = '#ffcf6e';
  ctx.beginPath();
  ctx.arc(px(star.x), py(star.y), Math.max(6, star.r * s), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = `11px ${FONT_MONO}`;
  ctx.fillText('KETHIS STAR', px(star.x), py(star.y) - 14);
  for (const p of game.world.planets) {
    const pos = planetPosition(p, game.world.time);
    ctx.fillStyle = p.colors[0];
    ctx.beginPath();
    ctx.arc(px(pos.x), py(pos.y), Math.max(4, p.size * s), 0, Math.PI * 2);
    ctx.fill();
    // Alternate the label side by planet so neighbours never collide.
    const above = p.id % 2 === 0;
    ctx.fillStyle = p.scanned ? '#7dff9e' : '#cfe8ff';
    ctx.font = `12px ${FONT_MONO}`;
    ctx.fillText(`${p.name}${p.scanned ? ' ✓' : ''}`, px(pos.x), py(pos.y) + (above ? -24 : 22));
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = `10px ${FONT_MONO}`;
    ctx.fillText(p.label, px(pos.x), py(pos.y) + (above ? -10 : 34));
  }
  ctx.fillStyle = '#9fc4e8';
  ctx.fillRect(px(game.world.station.x) - 4, py(game.world.station.y) - 4, 8, 8);
  ctx.fillStyle = '#cfe8ff';
  ctx.font = `12px ${FONT_MONO}`;
  ctx.fillText('HELIX STATION', px(game.world.station.x), py(game.world.station.y) - 10);
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(px(game.ship.x), py(game.ship.y));
  ctx.rotate(game.ship.angle);
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(-5, -5);
  ctx.lineTo(-5, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = `12px ${FONT_MONO}`;
  ctx.fillText('M / Esc to close — green ticks are surveyed worlds', w / 2, h - 18);
}

function drawShop(ctx, game) {
  const { w, h } = game.view;
  ctx.fillStyle = 'rgba(3, 6, 13, 0.6)';
  ctx.fillRect(0, 0, w, h);
  const { x0, y0, panelW, panelH } = shopButtons(w, h);
  panel(ctx, x0, y0, panelW, panelH);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf6ff';
  ctx.font = `700 19px ${FONT_MONO}`;
  ctx.fillText('HELIX STATION — SUPPLY DOCK', x0 + 24, y0 + 34);
  ctx.fillStyle = COLORS.accent;
  ctx.font = `600 14px ${FONT_MONO}`;
  ctx.fillText(`◈ ${game.ship.credits} credits`, x0 + 24, y0 + 58);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = `12px ${FONT_MONO}`;
  ctx.fillText(`Cargo: ${cargoSummary(game.ship)}`, x0 + 24, y0 + 78);
  const lines = shopLines(game.ship);
  lines.forEach((line, i) => {
    const y = y0 + 108 + i * 34;
    ctx.fillStyle = line.maxed ? COLORS.hudDim : COLORS.hud;
    ctx.font = `600 13px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.fillText(`[${line.key}] ${line.label}`, x0 + 24, y + 11);
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText(line.detail, x0 + 250, y + 11);
    ctx.textAlign = 'right';
    if (line.sell) {
      ctx.fillStyle = COLORS.ok;
      ctx.fillText('SELL', x0 + panelW - 24, y + 11);
    } else if (line.maxed) {
      ctx.fillStyle = COLORS.hudDim;
      ctx.fillText('MAX', x0 + panelW - 24, y + 11);
    } else {
      ctx.fillStyle = COLORS.accent;
      ctx.fillText(`${line.cost} cr`, x0 + panelW - 24, y + 11);
    }
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = `12px ${FONT_MONO}`;
  ctx.fillText(game.shopMessage || 'Press a number key or click a row — F / Esc to undock', w / 2, y0 + panelH - 16);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = `700 14px ${FONT_MONO}`;
  ctx.fillText('✕', x0 + panelW - 28, y0 + 26);
}

function drawOver(ctx, game) {
  const { w, h } = game.view;
  ctx.fillStyle = 'rgba(3, 6, 13, 0.8)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = game.won ? COLORS.ok : COLORS.accent;
  ctx.font = `800 ${Math.min(52, w * 0.06)}px ${FONT_UI}`;
  ctx.fillText(game.won ? 'SECTOR CHARTED' : 'SURVEY INCOMPLETE', w / 2, h * 0.32);
  ctx.fillStyle = COLORS.hud;
  ctx.font = `16px ${FONT_MONO}`;
  const found = game.world.planets.filter((p) => p.scanned).length;
  const lines = [
    `Survey score: ${game.score} / ${TARGET_SCORE}`,
    `Worlds surveyed: ${found} / ${game.world.planets.length}`,
    `Credits earned: ${game.ship.credits} cr`,
    game.won ? `Time to spare: ${formatTime(game.timeLeft)}` : 'The sol timer ran out.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.42 + i * 28));
  for (const b of overButtons(w, h)) button(ctx, b, b.label);
}

export function render(ctx, game) {
  const { w, h, dpr } = game.view;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cam = cameraOf(game);
  drawStarfield(ctx, game, cam);
  drawStar(ctx, game, cam);
  for (const planet of game.world.planets) drawPlanet(ctx, game, cam, planet);
  drawStation(ctx, game, cam);
  drawAsteroids(ctx, game, cam);
  drawParticles(ctx, game, cam);
  drawShip(ctx, game, cam);
  drawScanVisuals(ctx, game, cam);
  if (game.screen === 'title') {
    drawTitle(ctx, game);
  } else if (game.screen === 'over') {
    drawHud(ctx, game);
    drawOver(ctx, game);
  } else {
    drawHud(ctx, game);
    if (game.mapOpen) drawMap(ctx, game);
    else if (game.shopOpen) drawShop(ctx, game);
    else if (game.paused) {
      ctx.fillStyle = 'rgba(3, 6, 13, 0.6)';
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#eaf6ff';
      ctx.font = `700 34px ${FONT_MONO}`;
      ctx.fillText('PAUSED — P to resume', w / 2, h / 2);
    }
  }
}
