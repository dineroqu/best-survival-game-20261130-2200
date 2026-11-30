// Emberfall — everything the eye sees. The world is drawn in flat, warm
// shapes; the day-night light is a darkness layer with holes punched where
// the fires and the torch burn.
import { CANVAS_WIDTH, CANVAS_HEIGHT, CAMPFIRE_LIGHT_RADIUS, TORCH_LIGHT_RADIUS, PLAYER_LIGHT_RADIUS } from './config.js';
import { clamp, lerp } from './random.js';
import { drawPlayer } from './player.js';
import { drawWolf } from './creatures.js';

const SKY_DAY = { r: 135, g: 206, b: 235 };
const SKY_DUSK = { r: 232, g: 138, b: 84 };
const SKY_NIGHT = { r: 10, g: 16, b: 44 };

export function skyColor(nightness, duskness) {
  const mix = (a, b, t) => Math.round(lerp(a, b, t));
  let base = SKY_DAY;
  let target = SKY_DUSK;
  let t = duskness;
  if (nightness > 0) {
    base = SKY_DUSK;
    target = SKY_NIGHT;
    t = nightness;
  }
  return `rgb(${mix(base.r, target.r, t)}, ${mix(base.g, target.g, t)}, ${mix(base.b, target.b, t)})`;
}

export function drawWorld(ctx, game, camera, animTime) {
  const { world } = game;
  const view = {
    left: camera.x - CANVAS_WIDTH / 2 - 60,
    top: camera.y - CANVAS_HEIGHT / 2 - 60,
    right: camera.x + CANVAS_WIDTH / 2 + 60,
    bottom: camera.y + CANVAS_HEIGHT / 2 + 60,
  };
  const onScreen = (x, y, margin) =>
    x > view.left - margin && x < view.right + margin && y > view.top - margin && y < view.bottom + margin;

  // Grass base.
  ctx.fillStyle = '#6da34f';
  ctx.fillRect(view.left, view.top, view.right - view.left, view.bottom - view.top);
  for (const patch of world.groundPatches) {
    if (!onScreen(patch.x, patch.y, patch.rx)) continue;
    ctx.fillStyle = patch.shade > 0.66 ? '#7fb069' : patch.shade > 0.33 ? '#639a4b' : '#5b8f45';
    ctx.beginPath();
    ctx.ellipse(patch.x, patch.y, patch.rx, patch.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Camp clearing: worn dirt where the survivor woke up.
  ctx.fillStyle = '#b59a6a';
  ctx.beginPath();
  ctx.ellipse(world.spawn.x, world.spawn.y, 190, 130, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c4a878';
  ctx.beginPath();
  ctx.ellipse(world.spawn.x, world.spawn.y, 140, 92, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Pond with a sandy shore.
  ctx.fillStyle = '#d9c08a';
  ctx.beginPath();
  ctx.ellipse(world.pond.x, world.pond.y, world.pond.rx + 16, world.pond.ry + 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4d8fb5';
  ctx.beginPath();
  ctx.ellipse(world.pond.x, world.pond.y, world.pond.rx, world.pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const wave = Math.sin(animTime * 1.4 + i * 2.1) * 6;
    ctx.beginPath();
    ctx.ellipse(world.pond.x - 60 + i * 60, world.pond.y - 40 + i * 40 + wave, 42, 7, 0, 0, Math.PI);
    ctx.stroke();
  }

  // Grass tufts and flowers.
  ctx.strokeStyle = '#4e7d3a';
  ctx.lineWidth = 2;
  for (const tuft of world.grass) {
    if (!onScreen(tuft.x, tuft.y, 20)) continue;
    ctx.beginPath();
    ctx.moveTo(tuft.x - 4, tuft.y);
    ctx.lineTo(tuft.x - 6 + tuft.lean * 10, tuft.y - tuft.tall);
    ctx.moveTo(tuft.x, tuft.y);
    ctx.lineTo(tuft.x + tuft.lean * 10, tuft.y - tuft.tall - 2);
    ctx.moveTo(tuft.x + 4, tuft.y);
    ctx.lineTo(tuft.x + 6 + tuft.lean * 10, tuft.y - tuft.tall);
    ctx.stroke();
  }
  for (const flower of world.flowers) {
    if (!onScreen(flower.x, flower.y, 12)) continue;
    ctx.fillStyle = flower.petal;
    ctx.beginPath();
    ctx.arc(flower.x, flower.y - 4, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3f7031';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(flower.x, flower.y - 2);
    ctx.lineTo(flower.x, flower.y + 3);
    ctx.stroke();
  }

  // Resources, sorted so nearer things draw over farther ones.
  const drawables = [...world.resources].sort((a, b) => a.y - b.y);
  for (const resource of drawables) {
    if (!onScreen(resource.x, resource.y, 80)) continue;
    drawResource(ctx, resource, animTime);
  }

  // Walls, then campfires, then wolves, then the player.
  for (const wall of game.walls) {
    if (!onScreen(wall.x, wall.y, 60)) continue;
    drawWall(ctx, wall);
  }
  for (const fire of game.fires) {
    if (!onScreen(fire.x, fire.y, CAMPFIRE_LIGHT_RADIUS)) continue;
    drawCampfire(ctx, fire, animTime);
  }
  for (const wolf of game.wolves) {
    if (!onScreen(wolf.x, wolf.y, 80)) continue;
    drawWolf(ctx, wolf, game.nightness > 0.4, animTime);
  }
  drawPlayer(ctx, game.player, animTime);

  drawParticles(ctx, game);
  drawFloats(ctx, game);
}

function drawResource(ctx, resource, animTime) {
  const sway = Math.sin(animTime * 1.1 + resource.sway) * 2.5;
  const shake = resource.hp < resource.maxHp ? Math.sin(animTime * 30) * 1.5 : 0;
  ctx.save();
  ctx.translate(resource.x + shake, resource.y);
  if (resource.kind === 'tree') {
    ctx.fillStyle = 'rgba(20, 26, 12, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(-6, -26, 12, 30);
    ctx.fillStyle = '#2f6b33';
    ctx.beginPath();
    ctx.arc(sway, -52, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d8b40';
    ctx.beginPath();
    ctx.arc(sway - 12, -40, 17, 0, Math.PI * 2);
    ctx.arc(sway + 13, -42, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#57a85c';
    ctx.beginPath();
    ctx.arc(sway - 4, -62, 11, 0, Math.PI * 2);
    ctx.fill();
  } else if (resource.kind === 'rock') {
    ctx.fillStyle = 'rgba(20, 26, 12, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8d949e';
    ctx.beginPath();
    ctx.moveTo(-22, 4);
    ctx.lineTo(-14, -20);
    ctx.lineTo(4, -26);
    ctx.lineTo(20, -8);
    ctx.lineTo(16, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#aab0ba';
    ctx.beginPath();
    ctx.moveTo(-14, -20);
    ctx.lineTo(4, -26);
    ctx.lineTo(10, -12);
    ctx.lineTo(-6, -8);
    ctx.closePath();
    ctx.fill();
  } else if (resource.kind === 'bush') {
    ctx.fillStyle = 'rgba(20, 26, 12, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f6b33';
    ctx.beginPath();
    ctx.arc(-8, -8, 13, 0, Math.PI * 2);
    ctx.arc(9, -10, 12, 0, Math.PI * 2);
    ctx.arc(0, -16, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5d73';
    for (const [bx, by] of [[-10, -12], [2, -18], [11, -8], [-2, -6]]) {
      ctx.beginPath();
      ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (resource.kind === 'log') {
    ctx.fillStyle = 'rgba(20, 26, 12, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 28, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath();
    ctx.ellipse(0, -2, 26, 10, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c89b6a';
    ctx.beginPath();
    ctx.ellipse(-24, -6, 6, 8, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-24, -6, 3, 4, 0.15, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Chop marks: the resource flashes its remaining hits.
  if (resource.hp < resource.maxHp) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < resource.hp; i++) {
      ctx.fillRect(-12 + i * 10, -78, 7, 4);
    }
  }
  ctx.restore();
}

function drawWall(ctx, wall) {
  ctx.save();
  ctx.translate(wall.x, wall.y);
  ctx.fillStyle = 'rgba(20, 26, 12, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(-26, -22, 52, 28);
  ctx.fillStyle = '#a9743f';
  ctx.fillRect(-26, -22, 52, 9);
  ctx.strokeStyle = '#5d3a1e';
  ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 17, -22);
    ctx.lineTo(i * 17, 6);
    ctx.stroke();
  }
  if (wall.hp < wall.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(-20, -32, 40, 5);
    ctx.fillStyle = '#ff8a5c';
    ctx.fillRect(-20, -32, 40 * (wall.hp / wall.maxHp), 5);
  }
  ctx.restore();
}

function drawCampfire(ctx, fire, animTime) {
  ctx.save();
  ctx.translate(fire.x, fire.y);
  // Stone ring.
  ctx.fillStyle = '#8d949e';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 22, Math.sin(a) * 8, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Crossed logs.
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-12, 4);
  ctx.lineTo(12, -4);
  ctx.moveTo(12, 4);
  ctx.lineTo(-12, -4);
  ctx.stroke();
  if (fire.lit) {
    const flick = Math.sin(animTime * 12 + fire.x) * 2.5 + Math.sin(animTime * 23) * 1.5;
    const height = 26 + Math.sin(animTime * 9) * 4;
    ctx.fillStyle = '#ff7b2f';
    ctx.beginPath();
    ctx.moveTo(-11, 2);
    ctx.quadraticCurveTo(-8 + flick, -height, 0, -height - 8);
    ctx.quadraticCurveTo(8 + flick, -height, 11, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(-6, 2);
    ctx.quadraticCurveTo(-3 + flick, -height * 0.6, 0, -height * 0.6 - 4);
    ctx.quadraticCurveTo(3 + flick, -height * 0.6, 6, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.moveTo(-3, 2);
    ctx.quadraticCurveTo(flick * 0.5, -height * 0.32, 0, -height * 0.32 - 2);
    ctx.quadraticCurveTo(-flick * 0.5, -height * 0.32, 3, 2);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#3a3a3a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, game) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px Georgia, serif';
  for (const f of game.floats) {
    ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
    ctx.fillStyle = '#1c2416';
    ctx.fillText(f.text, f.x + 1, f.y + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

export function drawLighting(ctx, game, camera, animTime) {
  const nightness = game.nightness;
  const duskness = game.duskness;
  if (nightness <= 0.02 && duskness <= 0.02 && !game.raining) return;
  // One reusable darkness layer, cleared and repainted each frame.
  if (!drawLighting.layer) {
    drawLighting.layer = document.createElement('canvas');
    drawLighting.layer.width = CANVAS_WIDTH;
    drawLighting.layer.height = CANVAS_HEIGHT;
  }
  const light = drawLighting.layer;
  const lctx = light.getContext('2d');
  lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const darkness = 0.18 + nightness * 0.62 + duskness * 0.18 + (game.raining ? 0.08 : 0);
  lctx.fillStyle = `rgba(8, 14, 42, ${clamp(darkness, 0, 0.85)})`;
  lctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  lctx.globalCompositeOperation = 'destination-out';

  const punch = (worldX, worldY, radius, strength) => {
    const sx = worldX - camera.x + CANVAS_WIDTH / 2;
    const sy = worldY - camera.y + CANVAS_HEIGHT / 2;
    const gradient = lctx.createRadialGradient(sx, sy, radius * 0.15, sx, sy, radius);
    gradient.addColorStop(0, `rgba(0,0,0,${strength})`);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = gradient;
    lctx.beginPath();
    lctx.arc(sx, sy, radius, 0, Math.PI * 2);
    lctx.fill();
  };

  punch(game.player.x, game.player.y, PLAYER_LIGHT_RADIUS + 60, 0.55);
  if (game.player.torchSeconds > 0) {
    const flicker = 1 + Math.sin(animTime * 11) * 0.05;
    punch(game.player.x, game.player.y, TORCH_LIGHT_RADIUS * flicker, 0.95);
  }
  for (const fire of game.fires) {
    if (!fire.lit) continue;
    const flicker = 1 + Math.sin(animTime * 9 + fire.x) * 0.07;
    punch(fire.x, fire.y, CAMPFIRE_LIGHT_RADIUS * flicker, 0.97);
  }
  ctx.drawImage(light, 0, 0);

  // Warm glow pools around the fires, drawn additively over the dark.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const fire of game.fires) {
    if (!fire.lit) continue;
    const sx = fire.x - camera.x + CANVAS_WIDTH / 2;
    const sy = fire.y - camera.y + CANVAS_HEIGHT / 2;
    const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, CAMPFIRE_LIGHT_RADIUS);
    glow.addColorStop(0, 'rgba(255, 150, 50, 0.20)');
    glow.addColorStop(1, 'rgba(255, 150, 50, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, CAMPFIRE_LIGHT_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawWeather(ctx, game, camera, animTime) {
  if (game.raining) {
    ctx.save();
    ctx.strokeStyle = 'rgba(180, 200, 230, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const drop of game.world.rainDrops) {
      const x = ((drop.x * CANVAS_WIDTH + animTime * drop.speed * 0.25 + camera.x * 0.4) % (CANVAS_WIDTH + 40)) - 20;
      const y = ((drop.y * CANVAS_HEIGHT + animTime * drop.speed) % (CANVAS_HEIGHT + 40)) - 20;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + drop.len);
    }
    ctx.stroke();
    ctx.restore();
  } else if (game.nightness < 0.3) {
    // Drifting cloud shadows soften the daylight.
    ctx.save();
    ctx.fillStyle = 'rgba(30, 50, 30, 0.10)';
    for (const cloud of game.world.clouds) {
      const cx = (((cloud.x + animTime * cloud.speed) % (2600 + 700)) - 350) - camera.x + CANVAS_WIDTH / 2;
      const cy = cloud.y - camera.y + CANVAS_HEIGHT / 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cloud.rx, cloud.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
