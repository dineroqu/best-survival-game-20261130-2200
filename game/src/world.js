// Emberfall — the island. One seeded pass scatters the pond, the trees, the
// rocks, the berry bushes and the fallen logs, then the game only ever asks
// this file where things are and what stands in the way.
import { WORLD_WIDTH, WORLD_HEIGHT } from './config.js';
import { mulberry32, range, rangeInt, clamp, distance } from './random.js';

const MARGIN = 70;
const SPAWN_CLEARING = 260;

export function generateWorld(seed) {
  const rng = mulberry32(seed);
  const spawn = { x: WORLD_WIDTH / 2 - 320, y: WORLD_HEIGHT / 2 + 120 };
  const pond = { x: 1960, y: 480, rx: 330, ry: 205 };

  const groundPatches = [];
  for (let i = 0; i < 130; i++) {
    groundPatches.push({
      x: range(rng, 0, WORLD_WIDTH),
      y: range(rng, 0, WORLD_HEIGHT),
      rx: range(rng, 40, 150),
      ry: range(rng, 26, 80),
      shade: rng(),
    });
  }

  const grass = [];
  for (let i = 0; i < 320; i++) {
    grass.push({
      x: range(rng, MARGIN, WORLD_WIDTH - MARGIN),
      y: range(rng, MARGIN, WORLD_HEIGHT - MARGIN),
      lean: range(rng, -0.4, 0.4),
      tall: range(rng, 7, 14),
    });
  }

  const flowers = [];
  for (let i = 0; i < 80; i++) {
    flowers.push({
      x: range(rng, MARGIN, WORLD_WIDTH - MARGIN),
      y: range(rng, MARGIN, WORLD_HEIGHT - MARGIN),
      petal: ['#ffd166', '#ff8fa3', '#cdb4f6'][rangeInt(rng, 0, 2)],
    });
  }

  const farFromSpawn = (x, y, extra) =>
    distance(x, y, spawn.x, spawn.y) > SPAWN_CLEARING + extra;
  const outsidePond = (x, y, pad) => {
    const dx = (x - pond.x) / (pond.rx + pad);
    const dy = (y - pond.y) / (pond.ry + pad);
    return dx * dx + dy * dy > 1;
  };

  const resources = [];
  let id = 0;
  const scatter = (kind, count, radius, hp, tries) => {
    let placed = 0;
    let attempts = 0;
    while (placed < count && attempts < tries) {
      attempts++;
      const x = range(rng, MARGIN, WORLD_WIDTH - MARGIN);
      const y = range(rng, MARGIN, WORLD_HEIGHT - MARGIN);
      if (!farFromSpawn(x, y, radius) || !outsidePond(x, y, radius + 20)) continue;
      if (resources.some((r) => distance(x, y, r.x, r.y) < radius * 2 + 26)) continue;
      resources.push({ id: id++, kind, x, y, r: radius, hp, maxHp: hp, sway: rng() * Math.PI * 2 });
      placed++;
    }
  };

  scatter('tree', 96, 26, 3, 900);
  scatter('rock', 44, 22, 3, 600);
  scatter('bush', 36, 20, 1, 500);
  scatter('log', 16, 24, 2, 300);

  // A few friendly trees and bushes stay near camp so day one is never empty.
  resources.push({ id: id++, kind: 'tree', x: spawn.x - 150, y: spawn.y - 130, r: 26, hp: 3, maxHp: 3, sway: 1.2 });
  resources.push({ id: id++, kind: 'tree', x: spawn.x + 170, y: spawn.y - 90, r: 26, hp: 3, maxHp: 3, sway: 2.4 });
  resources.push({ id: id++, kind: 'bush', x: spawn.x + 120, y: spawn.y + 150, r: 20, hp: 1, maxHp: 1, sway: 0.6 });
  resources.push({ id: id++, kind: 'rock', x: spawn.x - 190, y: spawn.y + 110, r: 22, hp: 3, maxHp: 3, sway: 3.1 });

  const clouds = [];
  for (let i = 0; i < 5; i++) {
    clouds.push({
      x: range(rng, 0, WORLD_WIDTH),
      y: range(rng, 0, WORLD_HEIGHT),
      rx: range(rng, 180, 320),
      ry: range(rng, 70, 120),
      speed: range(rng, 4, 9),
    });
  }

  const rainDrops = [];
  for (let i = 0; i < 130; i++) {
    rainDrops.push({ x: rng(), y: rng(), speed: range(rng, 620, 900), len: range(rng, 12, 22) });
  }

  return {
    seed,
    spawn,
    pond,
    groundPatches,
    grass,
    flowers,
    resources,
    clouds,
    rainDrops,
    regrowing: [],
    nextId: id,
  };
}

export function resourceNear(world, x, y, reach) {
  let best = null;
  let bestDistance = Infinity;
  for (const resource of world.resources) {
    const d = distance(x, y, resource.x, resource.y) - resource.r;
    if (d < reach && d < bestDistance) {
      best = resource;
      bestDistance = d;
    }
  }
  return best;
}

export function pointInPond(world, x, y) {
  const dx = (x - world.pond.x) / world.pond.rx;
  const dy = (y - world.pond.y) / world.pond.ry;
  return dx * dx + dy * dy < 1;
}

export function blockedByWorld(world, x, y, radius, fires, walls) {
  if (x < MARGIN / 2 || x > WORLD_WIDTH - MARGIN / 2) return true;
  if (y < MARGIN / 2 || y > WORLD_HEIGHT - MARGIN / 2) return true;
  if (pointInPond(world, x, y)) return true;
  for (const resource of world.resources) {
    if (resource.kind === 'tree' || resource.kind === 'rock') {
      if (distance(x, y, resource.x, resource.y) < resource.r * 0.72 + radius) return true;
    }
  }
  for (const wall of walls) {
    if (distance(x, y, wall.x, wall.y) < 24 + radius) return true;
  }
  for (const fire of fires) {
    if (distance(x, y, fire.x, fire.y) < 26 + radius) return true;
  }
  return false;
}

export function clampToWorld(x, y) {
  return {
    x: clamp(x, 30, WORLD_WIDTH - 30),
    y: clamp(y, 30, WORLD_HEIGHT - 30),
  };
}
