// The station economy: sell what the hold carries, buy fuel and hull, and spend credits
// on the four upgrade tracks. Every price is a decision against the next survey run.
import { FUEL_PRICE, REPAIR_PRICE, RESOURCE_VALUE, RESOURCE_NAME, UPGRADES } from './config.js';
import { fuelCap } from './ship.js';
import { cargoCap, cargoUsed } from './scan.js';

export function sellCargo(ship) {
  let earned = 0;
  for (const kind of Object.keys(ship.cargo)) {
    earned += ship.cargo[kind] * RESOURCE_VALUE[kind];
    ship.cargo[kind] = 0;
  }
  ship.credits += earned;
  return earned;
}

export function fuelCost(ship) {
  return Math.ceil((fuelCap(ship) - ship.fuel) * FUEL_PRICE);
}

export function repairCost(ship) {
  return Math.ceil((100 - ship.hull) * REPAIR_PRICE);
}

export function upgradeCost(ship, kind) {
  const level = ship.upgrades[kind];
  const track = UPGRADES[kind];
  if (level >= track.costs.length) return null;
  return track.costs[level];
}

export function buyFuel(ship) {
  const cost = fuelCost(ship);
  if (cost <= 0) return { ok: false, why: 'Tank already full' };
  if (ship.credits < cost) return { ok: false, why: 'Not enough credits' };
  ship.credits -= cost;
  ship.fuel = fuelCap(ship);
  return { ok: true, why: `Tank filled for ${cost} cr` };
}

export function buyRepair(ship) {
  const cost = repairCost(ship);
  if (cost <= 0) return { ok: false, why: 'Hull already sound' };
  if (ship.credits < cost) return { ok: false, why: 'Not enough credits' };
  ship.credits -= cost;
  ship.hull = 100;
  return { ok: true, why: `Hull repaired for ${cost} cr` };
}

export function buyUpgrade(ship, kind) {
  const cost = upgradeCost(ship, kind);
  if (cost === null) return { ok: false, why: 'Already maxed out' };
  if (ship.credits < cost) return { ok: false, why: 'Not enough credits' };
  ship.credits -= cost;
  ship.upgrades[kind] += 1;
  return { ok: true, why: `${UPGRADES[kind].name} Mk${ship.upgrades[kind]} installed` };
}

export function shopLines(ship) {
  const lines = [
    { id: 'fuel', key: '1', label: 'Refuel tank', detail: `${Math.ceil(fuelCap(ship) - ship.fuel)} units`, cost: fuelCost(ship) },
    { id: 'repair', key: '2', label: 'Repair hull', detail: `${Math.ceil(100 - ship.hull)} pts`, cost: repairCost(ship) },
    { id: 'sell', key: '3', label: 'Sell cargo', detail: `${cargoUsed(ship)}/${cargoCap(ship)} units`, cost: 0, sell: true },
  ];
  const kinds = ['tank', 'scanner', 'shield', 'cargo'];
  kinds.forEach((kind, i) => {
    const track = UPGRADES[kind];
    const cost = upgradeCost(ship, kind);
    lines.push({
      id: kind,
      key: String(4 + i),
      label: `${track.name} Mk${ship.upgrades[kind] + 1}`,
      detail: cost === null ? 'MAX' : track.desc,
      cost: cost === null ? 0 : cost,
      maxed: cost === null,
    });
  });
  return lines;
}

export function cargoSummary(ship) {
  const parts = [];
  for (const kind of Object.keys(ship.cargo)) {
    if (ship.cargo[kind] > 0) parts.push(`${ship.cargo[kind]} ${RESOURCE_NAME[kind]}`);
  }
  return parts.length > 0 ? parts.join(', ') : 'empty';
}
