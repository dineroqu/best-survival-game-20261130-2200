// Emberfall — screenshot presets. Opening the game with ?shot=start (and the
// other names in shots.json) jumps straight into a fixed, frozen scene, so a
// screenshot taken of it is the same render every time.
import { CAMPFIRE_FUEL_MAX } from './config.js';

function placeWolves(game, positions) {
  game.wolves.length = 0;
  for (const [x, y, variant] of positions) {
    game.wolves.push({
      x, y,
      hp: 30, maxHp: 30,
      variant,
      state: 'circle',
      biteCooldown: 0,
      hitFlash: 0,
      trot: 1.2,
      wanderAngle: 0,
      dead: false,
      fade: 1,
    });
  }
}

export function applyShot(game, name) {
  const player = game.player;
  if (name === 'start') {
    game.day = 1;
    game.cycle = 0.08;
    player.x = game.world.spawn.x;
    player.y = game.world.spawn.y + 40;
    player.facing = -Math.PI / 2;
    player.inventory = { wood: 4, stone: 2, berry: 3, meat: 0, roast: 0, campfire: 0, wall: 0 };
    player.hp = 100;
    player.hunger = 92;
    game.fires.length = 0;
    game.walls.length = 0;
    game.wolves.length = 0;
    game.addToast('Day 1 — gather wood and stone before dark');
  } else if (name === 'gather') {
    game.day = 1;
    game.cycle = 0.32;
    player.x = game.world.spawn.x - 60;
    player.y = game.world.spawn.y - 60;
    player.facing = -0.6;
    player.inventory = { wood: 12, stone: 8, berry: 5, meat: 0, roast: 2, campfire: 1, wall: 1 };
    player.hp = 96;
    player.hunger = 78;
    player.selected = 0;
    game.fires.length = 0;
    game.fires.push({ x: game.world.spawn.x + 90, y: game.world.spawn.y + 70, fuel: CAMPFIRE_FUEL_MAX, lit: true });
    game.walls.length = 0;
    game.walls.push({ x: game.world.spawn.x + 150, y: game.world.spawn.y + 40, hp: 40, maxHp: 40 });
    game.wolves.length = 0;
    game.addFloat(player.x + 40, player.y - 40, '+3 wood', '#e8b04b');
    game.addToast('Campfire lit — now gather for the night');
  } else if (name === 'night') {
    game.day = 2;
    game.cycle = 0.84;
    player.x = game.world.spawn.x;
    player.y = game.world.spawn.y + 30;
    player.facing = 0.4;
    player.torchSeconds = 58;
    player.inventory = { wood: 9, stone: 4, berry: 2, meat: 2, roast: 3, campfire: 0, wall: 0 };
    player.hp = 78;
    player.hunger = 62;
    player.selected = 1;
    game.fires.length = 0;
    game.fires.push({ x: game.world.spawn.x - 70, y: game.world.spawn.y - 40, fuel: 64, lit: true });
    game.walls.length = 0;
    game.walls.push({ x: game.world.spawn.x + 120, y: game.world.spawn.y - 90, hp: 32, maxHp: 40 });
    const fireX = game.world.spawn.x - 70;
    const fireY = game.world.spawn.y - 40;
    // Wolves pace just outside the firelight, close enough to read clearly.
    placeWolves(game, [
      [fireX + 215, fireY - 95, 'ash'],
      [fireX - 205, fireY + 125, 'dusk'],
      [fireX + 160, fireY + 215, 'ash'],
    ]);
    game.raining = true;
    game.nightSpawned = true;
    game.addToast('Night 2 — the wolves are circling. Stay in the light!');
  } else if (name === 'end') {
    game.day = 4;
    game.cycle = 0.9;
    player.hp = 0;
    player.hunger = 12;
    player.x = game.world.spawn.x;
    player.y = game.world.spawn.y;
    game.score = 486;
    game.stats = { gathered: 21, built: 5, wolvesDown: 3 };
    game.fires.length = 0;
    game.fires.push({ x: game.world.spawn.x - 70, y: game.world.spawn.y - 40, fuel: 0, lit: false });
    game.walls.length = 0;
    placeWolves(game, [[player.x + 200, player.y - 90, 'dusk']]);
    game.screen = 'over';
  } else {
    return false;
  }
  game.updateLight();
  game.frozen = true;
  game.frozenTime = 12.5;
  game.screen = game.screen === 'over' ? 'over' : 'playing';
  game.camera.x = player.x;
  game.camera.y = player.y;
  return true;
}
