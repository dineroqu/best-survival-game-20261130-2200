// Emberfall — the survivor. Movement, hunger, health, the torch, and the
// little hooded figure the camera follows.
import {
  PLAYER_RADIUS,
  PLAYER_SPEED,
  AXE_SWING_SECONDS,
  HUNGER_DRAIN_PER_SECOND,
  STARVE_DAMAGE_PER_SECOND,
  WELL_FED_REGEN_PER_SECOND,
  FOOD_BERRY_HUNGER,
  FOOD_ROAST_HUNGER,
  FOOD_ROAST_HEAL,
  FOOD_MEAT_HUNGER,
  FOOD_MEAT_HARM,
} from './config.js';
import { clamp } from './random.js';
import { blockedByWorld } from './world.js';

export function createPlayer(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    hp: 100,
    maxHp: 100,
    hunger: 100,
    maxHunger: 100,
    facing: -Math.PI / 2,
    moving: false,
    swing: 0,
    swingAngle: 0,
    hurtFlash: 0,
    torchSeconds: 0,
    selected: 0,
    inventory: { wood: 0, stone: 0, berry: 2, meat: 0, roast: 0, campfire: 0, wall: 0 },
  };
}

export function updatePlayer(player, input, world, fires, walls, dt) {
  let dx = 0;
  let dy = 0;
  if (input.down('KeyW') || input.down('ArrowUp')) dy -= 1;
  if (input.down('KeyS') || input.down('ArrowDown')) dy += 1;
  if (input.down('KeyA') || input.down('ArrowLeft')) dx -= 1;
  if (input.down('KeyD') || input.down('ArrowRight')) dx += 1;
  const length = Math.hypot(dx, dy);
  player.moving = length > 0;
  if (length > 0) {
    dx /= length;
    dy /= length;
    player.facing = Math.atan2(dy, dx);
    const step = PLAYER_SPEED * dt;
    const nextX = player.x + dx * step;
    if (!blockedByWorld(world, nextX, player.y, PLAYER_RADIUS, fires, walls)) player.x = nextX;
    const nextY = player.y + dy * step;
    if (!blockedByWorld(world, player.x, nextY, PLAYER_RADIUS, fires, walls)) player.y = nextY;
  }
  if (player.swing > 0) player.swing -= dt;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
  if (player.torchSeconds > 0) player.torchSeconds -= dt;

  player.hunger = clamp(player.hunger - HUNGER_DRAIN_PER_SECOND * dt, 0, player.maxHunger);
  if (player.hunger <= 0) {
    player.hp = clamp(player.hp - STARVE_DAMAGE_PER_SECOND * dt, 0, player.maxHp);
  } else if (player.hunger > 60 && player.hp < player.maxHp) {
    player.hp = clamp(player.hp + WELL_FED_REGEN_PER_SECOND * dt, 0, player.maxHp);
  }
}

export function eatFood(player, kind) {
  const inv = player.inventory;
  if (kind === 'berry' && inv.berry > 0) {
    inv.berry--;
    player.hunger = clamp(player.hunger + FOOD_BERRY_HUNGER, 0, player.maxHunger);
    return 'Ate a berry (+18 food)';
  }
  if (kind === 'roast' && inv.roast > 0) {
    inv.roast--;
    player.hunger = clamp(player.hunger + FOOD_ROAST_HUNGER, 0, player.maxHunger);
    player.hp = clamp(player.hp + FOOD_ROAST_HEAL, 0, player.maxHp);
    return 'Ate roast food (+38 food, +6 health)';
  }
  if (kind === 'meat' && inv.meat > 0) {
    inv.meat--;
    player.hunger = clamp(player.hunger + FOOD_MEAT_HUNGER, 0, player.maxHunger);
    player.hp = clamp(player.hp - FOOD_MEAT_HARM, 0, player.maxHp);
    return 'Ate raw meat (+8 food, -4 health — cook it next time)';
  }
  return null;
}

export function hurtPlayer(player, amount, fromX, fromY) {
  player.hp = clamp(player.hp - amount, 0, player.maxHp);
  player.hurtFlash = 0.5;
  const push = 26;
  const angle = Math.atan2(player.y - fromY, player.x - fromX);
  player.x += Math.cos(angle) * push;
  player.y += Math.sin(angle) * push;
}

export function drawPlayer(ctx, player, animTime) {
  const bob = player.moving ? Math.sin(animTime * 11) * 2.5 : Math.sin(animTime * 2) * 1;
  ctx.save();
  ctx.translate(player.x, player.y + bob * 0.3);

  // Soft ground shadow.
  ctx.fillStyle = 'rgba(20, 26, 12, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 20, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cloak body.
  ctx.fillStyle = '#3f6d4e';
  ctx.beginPath();
  ctx.ellipse(0, 2, 15, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#355e43';
  ctx.fillRect(-14, 2, 28, 12);

  // Hood and face.
  ctx.fillStyle = '#2c4f38';
  ctx.beginPath();
  ctx.arc(0, -12, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(Math.cos(player.facing) * 3, -12 + Math.sin(player.facing) * 3, 7, 0, Math.PI * 2);
  ctx.fill();
  // Eyes look where the survivor walks.
  ctx.fillStyle = '#20242a';
  ctx.beginPath();
  ctx.arc(Math.cos(player.facing) * 5 - 2.5, -13 + Math.sin(player.facing) * 4, 1.4, 0, Math.PI * 2);
  ctx.arc(Math.cos(player.facing) * 5 + 2.5, -13 + Math.sin(player.facing) * 4, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Orange scarf — the survivor's one bright colour.
  ctx.strokeStyle = '#e8823a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, -4, 11, 0.3, Math.PI - 0.3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-9, -2);
  ctx.quadraticCurveTo(-16, 6 + bob, -13, 12 + bob);
  ctx.stroke();

  // Axe, raised while swinging.
  const swingLift = player.swing > 0 ? (player.swing / AXE_SWING_SECONDS) * -1.1 : 0;
  const axeAngle = player.facing + 0.7 + swingLift;
  const handX = Math.cos(player.facing) * 14;
  const handY = Math.sin(player.facing) * 14;
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(handX + Math.cos(axeAngle) * 20, handY + Math.sin(axeAngle) * 20);
  ctx.stroke();
  ctx.fillStyle = '#b9c4cc';
  ctx.beginPath();
  ctx.arc(handX + Math.cos(axeAngle) * 22, handY + Math.sin(axeAngle) * 22, 6, 0, Math.PI * 2);
  ctx.fill();

  // Lit torch in the other hand.
  if (player.torchSeconds > 0) {
    const tx = -Math.cos(player.facing) * 14;
    const ty = -Math.sin(player.facing) * 14;
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(tx, ty - 6);
    ctx.lineTo(tx, ty + 8);
    ctx.stroke();
    const flick = Math.sin(animTime * 13 + player.x) * 2;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(tx - 5, ty - 6);
    ctx.quadraticCurveTo(tx + flick, ty - 20, tx + 5, ty - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.moveTo(tx - 2.5, ty - 6);
    ctx.quadraticCurveTo(tx, ty - 13, tx + 2.5, ty - 6);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}
