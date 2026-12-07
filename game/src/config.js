// Void Cartographer — every tuning number, price and colour in one place, so balance
// changes never touch the simulation code.
export const WORLD = { size: 4200, starX: 2100, starY: 2100, starR: 200 };
export const SHIP = {
  radius: 13,
  turn: 3.6, // rad per second
  thrust: 300, // px per second squared
  maxSpeed: 430,
  drag: 0.1, // velocity retained per second is (1 - drag)
  fuelCap: 100,
  fuelBurn: 7, // per second of thrust
  brakeBurn: 3,
  hull: 100,
};
export const TIMER_SECONDS = 360;
export const TARGET_SCORE = 100;
export const SCAN = { baseRange: 280, baseTime: 2.4 };
export const FUEL_PRICE = 2; // credits per unit of fuel
export const REPAIR_PRICE = 1; // credits per 2 hull points
export const RESOURCE_VALUE = { he3: 14, mineral: 9, artifact: 40 };
export const RESOURCE_NAME = { he3: 'He-3', mineral: 'Ore', artifact: 'Artifact' };
export const UPGRADES = {
  tank: { name: 'Fuel Tank', desc: '+60 max fuel', costs: [60, 120] },
  scanner: { name: 'Scanner Array', desc: '+40% range, +35% speed', costs: [50, 100] },
  shield: { name: 'Shield Plating', desc: 'halves all damage', costs: [70, 140] },
  cargo: { name: 'Cargo Racks', desc: '+6 cargo slots', costs: [40, 90] },
};
export const PLANET_TYPES = {
  desert: { colors: ['#d9a05b', '#8a5a2b'], label: 'Desert world' },
  ocean: { colors: ['#3f7fd0', '#123a6b'], label: 'Ocean world' },
  volcanic: { colors: ['#c2452d', '#3d1408'], label: 'Volcanic world' },
  ice: { colors: ['#bcd8e8', '#5d7f95'], label: 'Ice world' },
  gas: { colors: ['#d8b06a', '#7a5a28'], label: 'Gas giant' },
  rocky: { colors: ['#9a8f85', '#4c443d'], label: 'Rocky world' },
};
export const PLANET_NAMES = ['Veyra', 'Kethis', 'Orro', 'Sable', 'Junho', 'Tessell'];
export const COLORS = {
  space: '#04060d',
  hud: '#cfe8ff',
  hudDim: '#7fa3c4',
  accent: '#ffd166',
  danger: '#ff5d5d',
  ok: '#7dff9e',
  panel: 'rgba(8, 18, 34, 0.88)',
  panelLine: '#2a4a68',
};
