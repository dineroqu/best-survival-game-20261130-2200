// Emberfall — the game itself. A top-down survival game on a seeded island:
// gather by day, keep the fire lit, and stay in the light when the wolves
// come out at night. Keyboard + mouse, no network, no build step.
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  DAY_LENGTH_SECONDS,
  DAYLIGHT_FRACTION,
  DUSK_FRACTION,
  GATHER_REACH,
  AXE_DAMAGE,
  AXE_SWING_SECONDS,
  SCORE_PER_DAY,
} from './config.js';
import { hashSeed, clamp } from './random.js';
import { generateWorld } from './world.js';
import { createPlayer, updatePlayer } from './player.js';
import { createWolves, spawnNightWolves, updateWolves, hitWolves } from './creatures.js';
import {
  SLOT_KEYS,
  gatherAt,
  updateRegrowing,
  craftCampfireKit,
  craftTorch,
  craftWallKit,
  placeCampfire,
  placeWall,
  refuelFire,
  cookAtFire,
  eatSelected,
  updateFires,
} from './items.js';
import { Input } from './input.js';
import { SoundFX } from './audio.js';
import { drawWorld, drawLighting, drawWeather, skyColor } from './render.js';
import { drawHud, drawTitleScreen, drawPauseScreen, drawGameOverScreen } from './hud.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot') || '';

const input = new Input(canvas);
const sounds = new SoundFX();

const game = {
  screen: 'title',
  day: 1,
  cycle: 0.08,
  nightness: 0,
  duskness: 0,
  world: generateWorld(hashSeed(`emberfall-${seed}`)),
  player: null,
  wolves: createWolves(),
  fires: [],
  walls: [],
  particles: [],
  floats: [],
  toasts: [],
  score: 0,
  bestScore: 0,
  stats: { gathered: 0, built: 0, wolvesDown: 0 },
  camera: { x: 0, y: 0 },
  shake: 0,
  raining: false,
  rainTimer: 45,
  rainLeft: 0,
  nightSpawned: false,
  animTime: 0,
  frozen: false,
  frozenTime: 0,
  sounds,
  addToast,
  addFloat,
  addParticles,
  updateLight,
};
game.player = createPlayer(game.world.spawn);
game.camera.x = game.player.x;
game.camera.y = game.player.y;

function addToast(text) {
  game.toasts.push({ text, life: 4.5 });
  if (game.toasts.length > 3) game.toasts.shift();
}

function addFloat(x, y, text, color) {
  game.floats.push({ x, y, text, color, life: 1.6, maxLife: 1.6 });
}

function addParticles(x, y, count, color) {
  for (let i = 0; i < count; i++) {
    game.particles.push({
      x: x + (Math.random() - 0.5) * 24,
      y: y + (Math.random() - 0.5) * 16,
      vx: (Math.random() - 0.5) * 90,
      vy: -Math.random() * 70 - 20,
      life: 0.7,
      maxLife: 0.7,
      color,
    });
  }
}

function updateLight() {
  const dayEnd = DAYLIGHT_FRACTION;
  const duskEnd = DAYLIGHT_FRACTION + DUSK_FRACTION;
  if (game.cycle < dayEnd) {
    game.nightness = 0;
    game.duskness = 0;
  } else if (game.cycle < duskEnd) {
    const t = (game.cycle - dayEnd) / DUSK_FRACTION;
    game.nightness = 0;
    game.duskness = t;
  } else {
    game.nightness = 1;
    game.duskness = 0;
  }
}

function resetRun() {
  game.world = generateWorld(hashSeed(`emberfall-${seed}`));
  game.player = createPlayer(game.world.spawn);
  game.wolves = createWolves();
  game.fires = [];
  game.walls = [];
  game.particles = [];
  game.floats = [];
  game.toasts = [];
  game.score = 0;
  game.stats = { gathered: 0, built: 0, wolvesDown: 0 };
  game.day = 1;
  game.cycle = 0.08;
  game.raining = false;
  game.rainTimer = 45;
  game.rainLeft = 0;
  game.nightSpawned = false;
  game.camera.x = game.player.x;
  game.camera.y = game.player.y;
  game.screen = 'playing';
  updateLight();
  addToast('Day 1 — gather wood, stone and berries before dark');
}

function swingAxe() {
  const player = game.player;
  if (player.swing > 0) return;
  player.swing = AXE_SWING_SECONDS;
  sounds.ensure();
  const aimX = player.x + Math.cos(player.facing) * 46;
  const aimY = player.y + Math.sin(player.facing) * 46;
  const hitWolf = hitWolves(game.wolves, game, aimX, aimY, 62, AXE_DAMAGE);
  if (!hitWolf) {
    const worldX = player.x + Math.cos(player.facing) * GATHER_REACH * 0.7;
    const worldY = player.y + Math.sin(player.facing) * GATHER_REACH * 0.7;
    gatherAt(game, worldX, worldY);
  }
}

function handleClick(click) {
  sounds.ensure();
  if (game.screen === 'title') {
    resetRun();
    return;
  }
  if (game.screen === 'over') {
    resetRun();
    return;
  }
  if (game.screen !== 'playing') return;
  const worldX = click.screenX + game.camera.x - CANVAS_WIDTH / 2;
  const worldY = click.screenY + game.camera.y - CANVAS_HEIGHT / 2;
  const player = game.player;
  player.facing = Math.atan2(worldY - player.y, worldX - player.x);
  const selected = player.selected;
  if (selected === 0) {
    swingAxe();
  } else if (selected === 1) {
    craftTorch(game);
  } else if (selected === 2 || selected === 3 || selected === 4) {
    eatSelected(game);
  } else if (selected === 5) {
    placeCampfire(game, worldX, worldY);
  } else if (selected === 6) {
    placeWall(game, worldX, worldY);
  }
}

function handleKeys() {
  if (input.pressed('Enter') && game.screen === 'title') {
    sounds.ensure();
    resetRun();
  }
  if (input.pressed('KeyR') && game.screen === 'over') {
    sounds.ensure();
    resetRun();
  }
  if ((input.pressed('KeyP') || input.pressed('Escape')) && (game.screen === 'playing' || game.screen === 'paused')) {
    game.screen = game.screen === 'playing' ? 'paused' : 'playing';
    sounds.click();
  }
  if (input.pressed('KeyM')) {
    sounds.ensure();
    const muted = sounds.toggleMute();
    addToast(muted ? 'Sound off' : 'Sound on');
  }
  if (game.screen !== 'playing') return;
  SLOT_KEYS.forEach((code, index) => {
    if (input.pressed(`Digit${index + 1}`)) {
      game.player.selected = index;
      sounds.click();
    }
  });
  if (input.pressed('KeyB')) craftCampfireKit(game);
  if (input.pressed('KeyT')) craftTorch(game);
  if (input.pressed('KeyW')) craftWallKit(game);
  if (input.pressed('KeyF')) cookAtFire(game);
  if (input.pressed('KeyE')) refuelFire(game);
  if (input.pressed('KeyQ')) eatSelected(game);
}

function update(dt) {
  handleKeys();
  let click = input.takeClick();
  while (click) {
    handleClick(click);
    click = input.takeClick();
  }
  if (game.screen !== 'playing') return;

  // The day turns.
  const previousCycle = game.cycle;
  game.cycle += dt / DAY_LENGTH_SECONDS;
  if (game.cycle >= 1) {
    game.cycle -= 1;
    game.day += 1;
    game.score += SCORE_PER_DAY;
    game.nightSpawned = false;
    sounds.dayStart();
    addToast(`Day ${game.day} — the sun is up. Gather while it lasts.`);
  }
  updateLight();
  const justTurnedNight = previousCycle < DAYLIGHT_FRACTION + DUSK_FRACTION && game.cycle >= DAYLIGHT_FRACTION + DUSK_FRACTION;
  if (justTurnedNight && !game.nightSpawned) {
    game.nightSpawned = true;
    spawnNightWolves(game.wolves, game, hashSeed(`emberfall-${seed}-night-${game.day}`));
    sounds.howl();
    addToast('Night falls — wolves are coming. Stay in the firelight!');
  }

  // Weather: rain comes and goes on its own clock.
  game.rainTimer -= dt;
  if (game.rainTimer <= 0) {
    if (game.raining) {
      game.raining = false;
      game.rainTimer = 45 + Math.random() * 50;
    } else {
      game.raining = true;
      game.rainLeft = 12 + Math.random() * 10;
      game.rainTimer = game.rainLeft;
      if (game.nightness < 0.5) addToast('Rain moves in — fires burn a little dimmer');
    }
  }

  updatePlayer(game.player, input, game.world, game.fires, game.walls, dt);
  updateWolves(game.wolves, game, dt);
  updateFires(game, dt);
  updateRegrowing(game.world, dt);

  for (const particle of game.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 160 * dt;
    particle.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const float of game.floats) {
    float.y -= 34 * dt;
    float.life -= dt;
  }
  game.floats = game.floats.filter((f) => f.life > 0);
  for (const toast of game.toasts) toast.life -= dt;
  game.toasts = game.toasts.filter((t) => t.life > 0);

  // Campfire embers drift up while it burns.
  for (const fire of game.fires) {
    if (fire.lit && Math.random() < dt * 6) {
      game.particles.push({
        x: fire.x + (Math.random() - 0.5) * 16,
        y: fire.y - 8,
        vx: (Math.random() - 0.5) * 12,
        vy: -46 - Math.random() * 30,
        life: 0.9,
        maxLife: 0.9,
        color: Math.random() < 0.5 ? '#ffb347' : '#ff7b2f',
      });
    }
  }

  // Camera follows the survivor, leaning a little toward the mouse so danger
  // shows up before it arrives.
  const lookX = (input.mouse.screenX - CANVAS_WIDTH / 2) * 0.22;
  const lookY = (input.mouse.screenY - CANVAS_HEIGHT / 2) * 0.22;
  const targetX = game.player.x + lookX;
  const targetY = game.player.y + lookY;
  game.camera.x += (targetX - game.camera.x) * Math.min(1, dt * 5);
  game.camera.y += (targetY - game.camera.y) * Math.min(1, dt * 5);
  game.camera.x = clamp(game.camera.x, CANVAS_WIDTH / 2 - 60, WORLD_WIDTH - CANVAS_WIDTH / 2 + 60);
  game.camera.y = clamp(game.camera.y, CANVAS_HEIGHT / 2 - 60, WORLD_HEIGHT - CANVAS_HEIGHT / 2 + 60);
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 30);

  if (game.player.hp <= 0) {
    game.screen = 'over';
    game.bestScore = Math.max(game.bestScore, game.score);
    sounds.gameOver();
  }
}

function render() {
  const animTime = game.frozen ? game.frozenTime : game.animTime;
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
  }
  ctx.translate(-game.camera.x + CANVAS_WIDTH / 2, -game.camera.y + CANVAS_HEIGHT / 2);
  drawWorld(ctx, game, game.camera, animTime);
  ctx.restore();

  // The sky tint and the night darkness sit over the world, under the HUD.
  ctx.save();
  ctx.fillStyle = skyColor(game.nightness, game.duskness);
  ctx.globalAlpha = 0.10 + game.duskness * 0.08;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.restore();
  drawLighting(ctx, game, game.camera, animTime);
  drawWeather(ctx, game, game.camera, animTime);

  if (game.screen === 'playing' || game.screen === 'paused') drawHud(ctx, game);
  if (game.screen === 'title') drawTitleScreen(ctx, game);
  if (game.screen === 'paused') drawPauseScreen(ctx, game);
  if (game.screen === 'over') {
    drawHud(ctx, game);
    drawGameOverScreen(ctx, game);
  }
}

let lastTime = performance.now();
function frame(now) {
  const dt = clamp((now - lastTime) / 1000, 0, 0.05);
  lastTime = now;
  if (!game.frozen) {
    game.animTime += dt;
    update(dt);
  }
  render();
  input.endFrame();
  requestAnimationFrame(frame);
}

updateLight();
if (shotName) {
  game.screen = 'playing';
  applyShot(game, shotName);
} else {
  addToast('Press ENTER to begin');
}
requestAnimationFrame(frame);

// A small handle for the play-test driver: state a script can read.
window.__emberfall = {
  game,
  state() {
    return {
      screen: game.screen,
      day: game.day,
      cycle: Number(game.cycle.toFixed(3)),
      hp: Math.round(game.player.hp),
      hunger: Math.round(game.player.hunger),
      wolves: game.wolves.length,
      fires: game.fires.length,
      walls: game.walls.length,
      score: game.score,
      inventory: { ...game.player.inventory },
    };
  },
};
