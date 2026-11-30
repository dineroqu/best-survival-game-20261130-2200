// Emberfall — the night's hunters. Ash wolves and dusk wolves stalk the
// survivor after dark, but they will not step into campfire light or torch
// light, so the fire you built is the wall that matters most.
import {
  WOLF_HP,
  WOLF_SPEED,
  WOLF_BITE_DAMAGE,
  WOLF_BITE_COOLDOWN,
  WOLF_SPAWN_COUNT_BASE,
  CAMPFIRE_LIGHT_RADIUS,
  TORCH_LIGHT_RADIUS,
  WOLF_CIRCLE_MARGIN,
} from './config.js';
import { mulberry32, range, clamp, distance } from './random.js';
import { hurtPlayer } from './player.js';

export function createWolves() {
  return [];
}

export function spawnNightWolves(wolves, game, rngSeed) {
  const rng = mulberry32(rngSeed);
  const count = Math.min(WOLF_SPAWN_COUNT_BASE + game.day, 6);
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = range(rng, 560, 760);
    wolves.push({
      x: game.player.x + Math.cos(angle) * dist,
      y: game.player.y + Math.sin(angle) * dist,
      hp: WOLF_HP,
      maxHp: WOLF_HP,
      variant: rng() < 0.5 ? 'ash' : 'dusk',
      state: 'stalk',
      biteCooldown: 0,
      hitFlash: 0,
      trot: rng() * Math.PI * 2,
      wanderAngle: rng() * Math.PI * 2,
      dead: false,
      fade: 1,
    });
  }
}

function lightKeepsWolfOut(game, x, y) {
  for (const fire of game.fires) {
    if (fire.lit && distance(x, y, fire.x, fire.y) < CAMPFIRE_LIGHT_RADIUS - 12) return true;
  }
  if (game.player.torchSeconds > 0) {
    if (distance(x, y, game.player.x, game.player.y) < TORCH_LIGHT_RADIUS - 8) return true;
  }
  return false;
}

export function updateWolves(wolves, game, dt) {
  const player = game.player;
  for (const wolf of wolves) {
    if (wolf.dead) {
      wolf.fade -= dt * 1.4;
      continue;
    }
    if (wolf.biteCooldown > 0) wolf.biteCooldown -= dt;
    if (wolf.hitFlash > 0) wolf.hitFlash -= dt;
    wolf.trot += dt * 9;

    const distToPlayer = distance(wolf.x, wolf.y, player.x, player.y);
    const insideLight = lightKeepsWolfOut(game, wolf.x, wolf.y);

    if (insideLight && distToPlayer > 60) {
      // Circle the edge of the nearest light — the fire, or the torch when
      // there is no fire — waiting for the flame to die.
      wolf.state = 'circle';
      let centerX = player.x;
      let centerY = player.y;
      let radius = TORCH_LIGHT_RADIUS + WOLF_CIRCLE_MARGIN;
      let nearestFire = null;
      let nearestFireDist = Infinity;
      for (const fire of game.fires) {
        if (!fire.lit) continue;
        const d = distance(wolf.x, wolf.y, fire.x, fire.y);
        if (d < nearestFireDist) {
          nearestFire = fire;
          nearestFireDist = d;
        }
      }
      if (nearestFire) {
        centerX = nearestFire.x;
        centerY = nearestFire.y;
        radius = CAMPFIRE_LIGHT_RADIUS + WOLF_CIRCLE_MARGIN;
      }
      const angle = Math.atan2(wolf.y - centerY, wolf.x - centerX) + dt * 0.55;
      const targetX = centerX + Math.cos(angle) * radius;
      const targetY = centerY + Math.sin(angle) * radius;
      moveToward(wolf, targetX, targetY, WOLF_SPEED * 0.55, dt, game);
    } else if (distToPlayer < 40) {
      wolf.state = 'attack';
      if (wolf.biteCooldown <= 0) {
        wolf.biteCooldown = WOLF_BITE_COOLDOWN;
        hurtPlayer(player, WOLF_BITE_DAMAGE, wolf.x, wolf.y);
        game.shake = 9;
        game.sounds.hurt();
        game.addToast('A wolf bit you! (-9 health)');
      }
    } else {
      wolf.state = 'stalk';
      moveToward(wolf, player.x, player.y, WOLF_SPEED * (game.raining ? 1.08 : 1), dt, game);
    }
  }
  for (let i = wolves.length - 1; i >= 0; i--) {
    if (wolves[i].dead && wolves[i].fade <= 0) wolves.splice(i, 1);
  }
}

function moveToward(wolf, tx, ty, speed, dt, game) {
  const dx = tx - wolf.x;
  const dy = ty - wolf.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const stepX = (dx / len) * speed * dt;
  const stepY = (dy / len) * speed * dt;
  // Walls hold: a wolf stopped by a wall chews on it instead of passing.
  const blocked = game.walls.some((wall) => {
    const nextX = wolf.x + stepX;
    const nextY = wolf.y + stepY;
    return distance(nextX, nextY, wall.x, wall.y) < 34;
  });
  if (blocked) {
    chewWall(game, wolf, dt);
    return;
  }
  wolf.x += stepX;
  wolf.y += stepY;
}

function chewWall(game, wolf, dt) {
  let nearest = null;
  let nearestDist = Infinity;
  for (const wall of game.walls) {
    const d = distance(wolf.x, wolf.y, wall.x, wall.y);
    if (d < nearestDist) {
      nearest = wall;
      nearestDist = d;
    }
  }
  if (!nearest) return;
  wolf.chew = (wolf.chew || 0) + dt;
  if (wolf.chew > 0.9) {
    wolf.chew = 0;
    nearest.hp -= 8;
    game.addParticles(nearest.x, nearest.y, 4, '#c89b6a');
    if (nearest.hp <= 0) {
      game.walls.splice(game.walls.indexOf(nearest), 1);
      game.addToast('A wolf tore down your wall!');
    }
  }
}

export function hitWolves(wolves, game, hx, hy, reach, damage) {
  let hitAny = false;
  for (const wolf of wolves) {
    if (wolf.dead) continue;
    if (distance(hx, hy, wolf.x, wolf.y) < reach) {
      wolf.hp -= damage;
      wolf.hitFlash = 0.22;
      const angle = Math.atan2(wolf.y - hy, wolf.x - hx);
      wolf.x += Math.cos(angle) * 22;
      wolf.y += Math.sin(angle) * 22;
      game.addParticles(wolf.x, wolf.y, 6, wolf.variant === 'ash' ? '#c9c9c9' : '#5a5f6e');
      hitAny = true;
      if (wolf.hp <= 0) {
        wolf.dead = true;
        game.stats.wolvesDown += 1;
        game.score += 25;
        game.player.inventory.meat += 2;
        game.addFloat(wolf.x, wolf.y, '+2 meat', '#ff9d76');
        game.addToast('Wolf driven off! It dropped 2 meat — cook it at a fire.');
        game.sounds.howl();
      }
    }
  }
  return hitAny;
}

export function drawWolf(ctx, wolf, isNight, animTime) {
  if (wolf.fade <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp(wolf.fade, 0, 1);
  ctx.translate(wolf.x, wolf.y);

  const body = wolf.variant === 'ash' ? '#b9bcc2' : '#4c5261';
  const belly = wolf.variant === 'ash' ? '#e8e6df' : '#8d93a5';
  const legSwing = Math.sin(wolf.trot) * 5;

  // Shadow.
  ctx.fillStyle = 'rgba(20, 26, 12, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 24, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tail.
  ctx.strokeStyle = body;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-20, -2);
  ctx.quadraticCurveTo(-32, -6 + Math.sin(animTime * 5 + wolf.trot) * 3, -30, -14);
  ctx.stroke();

  // Legs.
  ctx.strokeStyle = wolf.variant === 'ash' ? '#9a9da6' : '#3a3f4d';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-12, 6);
  ctx.lineTo(-12 + legSwing, 14);
  ctx.moveTo(12, 6);
  ctx.lineTo(12 - legSwing, 14);
  ctx.moveTo(-4, 8);
  ctx.lineTo(-4 - legSwing, 14);
  ctx.moveTo(6, 8);
  ctx.lineTo(6 + legSwing, 14);
  ctx.stroke();

  // Body and pale chest.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.ellipse(14, 4, 10, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head, ears, snout.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(22, -8, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(15, -16);
  ctx.lineTo(18, -26);
  ctx.lineTo(23, -17);
  ctx.closePath();
  ctx.moveTo(24, -17);
  ctx.lineTo(28, -26);
  ctx.lineTo(31, -15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.ellipse(31, -5, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20242a';
  ctx.beginPath();
  ctx.arc(36, -6, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Eyes glow red after dark, with a halo so the hunter reads in the dark.
  if (isNight) {
    ctx.fillStyle = 'rgba(255, 83, 71, 0.30)';
    ctx.beginPath();
    ctx.arc(24, -11, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(235, 238, 245, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 25, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = isNight ? '#ff5347' : '#2b2118';
  ctx.beginPath();
  ctx.arc(24, -11, isNight ? 3.2 : 2.4, 0, Math.PI * 2);
  ctx.fill();
  if (wolf.hitFlash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (wolf.hp < wolf.maxHp && !wolf.dead) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(-18, -34, 36, 5);
    ctx.fillStyle = '#ff5347';
    ctx.fillRect(-18, -34, 36 * (wolf.hp / wolf.maxHp), 5);
  }
  ctx.restore();
}
