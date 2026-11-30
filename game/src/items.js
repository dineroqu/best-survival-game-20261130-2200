// Emberfall — gathering, crafting and cooking. Wood and stone become the
// campfire that holds the night back; berries and meat become roast food at
// that same fire. Every choice spends one resource to save another.
import {
  GATHER_REACH,
  COST_CAMPFIRE,
  COST_TORCH,
  COST_WALL,
  REFUEL_WOOD,
  REFUEL_AMOUNT,
  CAMPFIRE_FUEL_MAX,
  TORCH_BURN_SECONDS,
  SCORE_PER_GATHER,
  SCORE_PER_BUILD,
} from './config.js';
import { distance } from './random.js';
import { resourceNear } from './world.js';
import { eatFood } from './player.js';

export const SLOT_NAMES = ['Axe', 'Torch', 'Berry', 'Meat', 'Roast', 'Campfire', 'Wall'];
export const SLOT_KEYS = ['1', '2', '3', '4', '5', '6', '7'];

export function slotCount(game, index) {
  const inv = game.player.inventory;
  switch (index) {
    case 0: return '∞';
    case 1: return game.player.torchSeconds > 0 ? `${Math.ceil(game.player.torchSeconds)}s` : '0';
    case 2: return String(inv.berry);
    case 3: return String(inv.meat);
    case 4: return String(inv.roast);
    case 5: return String(inv.campfire);
    case 6: return String(inv.wall);
    default: return '';
  }
}

export function gatherAt(game, worldX, worldY) {
  const gameRef = game;
  const resource = resourceNear(game.world, worldX, worldY, GATHER_REACH);
  if (!resource) return false;
  resource.hp -= 1;
  gameRef.sounds.chop();
  gameRef.addParticles(resource.x, resource.y - 10, 5, resource.kind === 'rock' ? '#9aa0a8' : '#7fb069');
  if (resource.hp > 0) {
    gameRef.addFloat(resource.x, resource.y - 30, '…', '#ffffff');
    return true;
  }
  const inv = gameRef.player.inventory;
  if (resource.kind === 'tree' || resource.kind === 'log') {
    inv.wood += 3;
    gameRef.addFloat(resource.x, resource.y - 30, '+3 wood', '#e8b04b');
  } else if (resource.kind === 'rock') {
    inv.stone += 3;
    gameRef.addFloat(resource.x, resource.y - 30, '+3 stone', '#c9ced6');
  } else if (resource.kind === 'bush') {
    inv.berry += 3;
    gameRef.addFloat(resource.x, resource.y - 30, '+3 berries', '#ff8fa3');
  }
  gameRef.stats.gathered += 1;
  gameRef.score += SCORE_PER_GATHER;
  gameRef.sounds.pickup();
  gameRef.world.resources.splice(gameRef.world.resources.indexOf(resource), 1);
  gameRef.world.regrowing.push({ kind: resource.kind, x: resource.x, y: resource.y, r: resource.r, timer: 60 });
  return true;
}

export function updateRegrowing(world, dt) {
  for (let i = world.regrowing.length - 1; i >= 0; i--) {
    const item = world.regrowing[i];
    item.timer -= dt;
    if (item.timer <= 0) {
      world.resources.push({
        id: world.nextId++,
        kind: item.kind,
        x: item.x,
        y: item.y,
        r: item.r,
        hp: item.kind === 'bush' ? 1 : 3,
        maxHp: item.kind === 'bush' ? 1 : 3,
        sway: 0.5,
      });
      world.regrowing.splice(i, 1);
    }
  }
}

export function craftCampfireKit(game) {
  const inv = game.player.inventory;
  if (inv.wood < COST_CAMPFIRE.wood || inv.stone < COST_CAMPFIRE.stone) {
    game.addToast(`Campfire needs ${COST_CAMPFIRE.wood} wood + ${COST_CAMPFIRE.stone} stone`);
    return false;
  }
  inv.wood -= COST_CAMPFIRE.wood;
  inv.stone -= COST_CAMPFIRE.stone;
  inv.campfire += 1;
  game.score += SCORE_PER_BUILD;
  game.sounds.craft();
  game.addToast('Campfire kit crafted — press 6, then click the ground to place it');
  return true;
}

export function craftTorch(game) {
  const inv = game.player.inventory;
  if (inv.wood < COST_TORCH.wood) {
    game.addToast(`A torch needs ${COST_TORCH.wood} wood`);
    return false;
  }
  inv.wood -= COST_TORCH.wood;
  game.player.torchSeconds = TORCH_BURN_SECONDS;
  game.sounds.craft();
  game.addToast(`Torch lit for ${TORCH_BURN_SECONDS} seconds — wolves keep their distance`);
  return true;
}

export function craftWallKit(game) {
  const inv = game.player.inventory;
  if (inv.wood < COST_WALL.wood) {
    game.addToast(`A wall needs ${COST_WALL.wood} wood`);
    return false;
  }
  inv.wood -= COST_WALL.wood;
  inv.wall += 1;
  game.score += SCORE_PER_BUILD;
  game.sounds.craft();
  game.addToast('Wall crafted — press 7, then click to raise it');
  return true;
}

export function placeCampfire(game, x, y) {
  const inv = game.player.inventory;
  if (inv.campfire <= 0) {
    game.addToast('No campfire kit — press B to craft one (5 wood + 3 stone)');
    return false;
  }
  if (game.fires.some((fire) => distance(x, y, fire.x, fire.y) < 90)) {
    game.addToast('Too close to another fire');
    return false;
  }
  inv.campfire -= 1;
  game.fires.push({ x, y, fuel: CAMPFIRE_FUEL_MAX, lit: true });
  game.stats.built += 1;
  game.sounds.craft();
  game.addFloat(x, y - 30, 'Campfire lit!', '#ffb347');
  game.addToast('Campfire lit — its light holds the wolves back');
  return true;
}

export function placeWall(game, x, y) {
  const inv = game.player.inventory;
  if (inv.wall <= 0) {
    game.addToast('No wall — press W to craft one (4 wood)');
    return false;
  }
  if (game.walls.some((wall) => distance(x, y, wall.x, wall.y) < 48)) {
    game.addToast('Too close to another wall');
    return false;
  }
  inv.wall -= 1;
  game.walls.push({ x, y, hp: 40, maxHp: 40 });
  game.stats.built += 1;
  game.sounds.craft();
  game.addFloat(x, y - 30, 'Wall raised', '#c89b6a');
  return true;
}

export function nearestFire(game, x, y, reach) {
  let best = null;
  let bestDistance = Infinity;
  for (const fire of game.fires) {
    const d = distance(x, y, fire.x, fire.y);
    if (fire.lit && d < reach && d < bestDistance) {
      best = fire;
      bestDistance = d;
    }
  }
  return best;
}

export function refuelFire(game) {
  const fire = nearestFire(game, game.player.x, game.player.y, 120);
  const inv = game.player.inventory;
  if (!fire) {
    game.addToast('Stand next to a campfire to feed it wood');
    return false;
  }
  if (inv.wood < REFUEL_WOOD) {
    game.addToast(`Feeding the fire needs ${REFUEL_WOOD} wood`);
    return false;
  }
  if (fire.fuel >= CAMPFIRE_FUEL_MAX - 1) {
    game.addToast('This fire is already full');
    return false;
  }
  inv.wood -= REFUEL_WOOD;
  fire.fuel = Math.min(CAMPFIRE_FUEL_MAX, fire.fuel + REFUEL_AMOUNT);
  game.sounds.craft();
  game.addFloat(fire.x, fire.y - 34, '+fuel', '#ffb347');
  return true;
}

export function cookAtFire(game) {
  const fire = nearestFire(game, game.player.x, game.player.y, 120);
  const inv = game.player.inventory;
  if (!fire) {
    game.addToast('Cooking needs a lit campfire — stand close to one');
    return false;
  }
  const cookable = inv.berry + inv.meat;
  if (cookable <= 0) {
    game.addToast('Nothing to cook — gather berries or hunt a wolf for meat');
    return false;
  }
  if (fire.fuel < 5) {
    game.addToast('The fire is nearly out — feed it wood first (E)');
    return false;
  }
  fire.fuel -= 5;
  const made = cookable;
  inv.roast += made;
  inv.berry = 0;
  inv.meat = 0;
  game.sounds.cook();
  game.addFloat(fire.x, fire.y - 34, `Cooked ${made} roast food`, '#ff9d76');
  game.addToast(`Cooked ${made} roast food (+38 food each, heals a little)`);
  return true;
}

export function eatSelected(game) {
  const selected = game.player.selected;
  const kind = selected === 2 ? 'berry' : selected === 3 ? 'meat' : selected === 4 ? 'roast' : null;
  if (!kind) {
    game.addToast('Select food in the hotbar first (3 berry, 4 meat, 5 roast)');
    return false;
  }
  const message = eatFood(game.player, kind);
  if (!message) {
    game.addToast(`No ${kind} left to eat`);
    return false;
  }
  game.sounds.eat();
  game.addToast(message);
  return true;
}

export function updateFires(game, dt) {
  for (const fire of game.fires) {
    if (!fire.lit) continue;
    fire.fuel -= 0.45 * dt;
    if (fire.fuel <= 0) {
      fire.fuel = 0;
      fire.lit = false;
      game.addToast('A campfire burned out! Feed it wood (E) before night.');
    }
  }
}
