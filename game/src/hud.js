// Emberfall — the HUD and the screens. Health, hunger, the day dial and the
// hotbar are drawn in the same warm, chunky art as the world itself.
import { CANVAS_WIDTH, CANVAS_HEIGHT } from './config.js';
import { SLOT_NAMES, slotCount } from './items.js';
import { clamp } from './random.js';

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(24, 30, 18, ${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 176, 75, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, fraction, fill, label) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, Math.max(0, (w - 4) * clamp(fraction, 0, 1)), h - 4, 4);
  ctx.fill();
  ctx.fillStyle = '#fff8e7';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 8, y + h / 2 + 4.5);
}

export function drawHud(ctx, game) {
  const player = game.player;
  ctx.save();
  ctx.textAlign = 'left';

  // Top-left status panel.
  panel(ctx, 14, 12, 300, 108, 0.72);
  ctx.fillStyle = '#e8b04b';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText('EMBERFALL', 28, 36);
  ctx.fillStyle = '#fff8e7';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText(`Day ${game.day}`, 28, 58);
  drawClockDial(ctx, 268, 44, 26, game);
  bar(ctx, 28, 68, 220, 18, player.hp / player.maxHp, '#c94f43', `HP ${Math.ceil(player.hp)}`);
  bar(ctx, 28, 92, 220, 18, player.hunger / player.maxHunger, '#e8823a', `FOOD ${Math.ceil(player.hunger)}`);
  if (player.torchSeconds > 0) {
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText(`Torch ${Math.ceil(player.torchSeconds)}s`, 258, 100);
  }

  // Score, top-right.
  panel(ctx, CANVAS_WIDTH - 214, 12, 200, 52, 0.72);
  ctx.fillStyle = '#fff8e7';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(`Score ${game.score}`, CANVAS_WIDTH - 200, 34);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`Wolves down: ${game.stats.wolvesDown}`, CANVAS_WIDTH - 200, 54);

  // Craft panel, right side.
  panel(ctx, CANVAS_WIDTH - 214, 76, 200, 168, 0.66);
  ctx.fillStyle = '#e8b04b';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('CRAFT & COOK', CANVAS_WIDTH - 200, 98);
  ctx.fillStyle = '#fff8e7';
  ctx.font = '13px Georgia, serif';
  const lines = [
    'B  Campfire  5 wood + 3 stone',
    'T  Torch  2 wood (75s light)',
    'W  Wall  4 wood',
    'F  Cook at a fire',
    'E  Feed a fire  2 wood',
    'Q  Eat selected food',
    'P  Pause    M  Mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, CANVAS_WIDTH - 200, 120 + i * 17));

  // Hotbar along the bottom.
  const slotSize = 62;
  const gap = 8;
  const totalWidth = SLOT_NAMES.length * slotSize + (SLOT_NAMES.length - 1) * gap;
  const startX = (CANVAS_WIDTH - totalWidth) / 2;
  const y = CANVAS_HEIGHT - slotSize - 14;
  for (let i = 0; i < SLOT_NAMES.length; i++) {
    const x = startX + i * (slotSize + gap);
    const selected = player.selected === i;
    ctx.fillStyle = selected ? 'rgba(232, 176, 75, 0.92)' : 'rgba(24, 30, 18, 0.78)';
    ctx.beginPath();
    ctx.roundRect(x, y, slotSize, slotSize, 9);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffe08a' : 'rgba(232, 176, 75, 0.5)';
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.stroke();
    drawSlotIcon(ctx, i, x + slotSize / 2, y + 26, game);
    ctx.fillStyle = selected ? '#241a08' : '#fff8e7';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(SLOT_NAMES[i], x + slotSize / 2, y + slotSize - 8);
    ctx.fillStyle = selected ? '#241a08' : '#ffd166';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(slotCount(game, i), x + 5, y + 15);
    ctx.fillStyle = selected ? '#241a08' : 'rgba(255,248,231,0.75)';
    ctx.font = '11px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(i + 1), x + slotSize - 5, y + 15);
  }

  // Toasts under the top bar.
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px Georgia, serif';
  game.toasts.forEach((toast, i) => {
    const alpha = clamp(toast.life / 1.2, 0, 1);
    ctx.fillStyle = `rgba(24, 30, 18, ${0.75 * alpha})`;
    const width = ctx.measureText(toast.text).width + 28;
    ctx.beginPath();
    ctx.roundRect((CANVAS_WIDTH - width) / 2, 128 + i * 30, width, 24, 8);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 248, 231, ${alpha})`;
    ctx.fillText(toast.text, CANVAS_WIDTH / 2, 145 + i * 30);
  });

  // Low-health pulse at the screen edge.
  if (player.hp < 30 && game.screen === 'playing') {
    const pulse = 0.16 + Math.sin(game.animTime * 5) * 0.08;
    ctx.strokeStyle = `rgba(201, 79, 67, ${pulse})`;
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }
  // Hurt flash.
  if (player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(201, 79, 67, ${player.hurtFlash * 0.35})`;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }
  ctx.restore();
}

function drawClockDial(ctx, cx, cy, radius, game) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e8b04b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  const angle = -Math.PI / 2 + game.cycle * Math.PI * 2;
  const sunX = Math.cos(angle) * (radius - 7);
  const sunY = Math.sin(angle) * (radius - 7);
  ctx.fillStyle = game.nightness > 0.5 ? '#dfe6ff' : '#ffd166';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,248,231,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -radius + 3);
  ctx.lineTo(0, -radius + 8);
  ctx.stroke();
  ctx.restore();
}

function drawSlotIcon(ctx, index, cx, cy, game) {
  ctx.save();
  ctx.translate(cx, cy);
  if (index === 0) {
    ctx.strokeStyle = '#c89b6a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-8, 10);
    ctx.lineTo(8, -8);
    ctx.stroke();
    ctx.fillStyle = '#dfe6ee';
    ctx.beginPath();
    ctx.arc(10, -10, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (index === 1) {
    ctx.strokeStyle = '#8a5a33';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.lineTo(0, -2);
    ctx.stroke();
    ctx.fillStyle = game.player.torchSeconds > 0 ? '#ffb347' : '#5a5a5a';
    ctx.beginPath();
    ctx.moveTo(-5, -2);
    ctx.quadraticCurveTo(0, -16, 5, -2);
    ctx.closePath();
    ctx.fill();
  } else if (index === 2) {
    ctx.fillStyle = '#ff5d73';
    ctx.beginPath();
    ctx.arc(-4, 2, 5, 0, Math.PI * 2);
    ctx.arc(5, -2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f6b33';
    ctx.beginPath();
    ctx.arc(0, -8, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (index === 3) {
    ctx.fillStyle = '#c96f4a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 7, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8e6df';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5, 3, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (index === 4) {
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 7, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(-3, -6, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (index === 5) {
    ctx.fillStyle = '#ff7b2f';
    ctx.beginPath();
    ctx.moveTo(-7, 8);
    ctx.quadraticCurveTo(0, -12, 7, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.moveTo(-3, 6);
    ctx.quadraticCurveTo(0, -4, 3, 6);
    ctx.closePath();
    ctx.fill();
  } else if (index === 6) {
    ctx.fillStyle = '#a9743f';
    ctx.fillRect(-11, -8, 22, 16);
    ctx.strokeStyle = '#5d3a1e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, -8);
    ctx.lineTo(-4, 8);
    ctx.moveTo(4, -8);
    ctx.lineTo(4, 8);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawTitleScreen(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 16, 8, 0.55)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8b04b';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('EMBERFALL', CANVAS_WIDTH / 2, 190);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'italic 26px Georgia, serif';
  ctx.fillText('Keep the fire lit. Survive the night.', CANVAS_WIDTH / 2, 232);
  ctx.fillStyle = '#fff8e7';
  ctx.font = '17px Georgia, serif';
  const lines = [
    'Gather wood, stone and berries by day — chop trees, crack rocks, pick bushes.',
    'Craft a campfire (B), a torch (T) and walls (W). Cook berries and meat at the fire (F).',
    'When night falls the wolves come. Firelight holds them back. Hunger never stops.',
    '',
    'Move  WASD / arrows      Gather & fight  Click      Eat  Q      Feed fire  E      Pause  P',
  ];
  lines.forEach((line, i) => ctx.fillText(line, CANVAS_WIDTH / 2, 300 + i * 30));
  const blink = 0.6 + Math.sin(game.animTime * 3) * 0.4;
  ctx.fillStyle = `rgba(255, 224, 138, ${blink})`;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('Press ENTER or click to begin', CANVAS_WIDTH / 2, 520);
  if (game.bestScore > 0) {
    ctx.fillStyle = '#ffd166';
    ctx.font = '15px Georgia, serif';
    ctx.fillText(`Best so far: ${game.bestScore} points`, CANVAS_WIDTH / 2, 556);
  }
  ctx.restore();
}

export function drawPauseScreen(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 16, 8, 0.6)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff8e7';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('Paused', CANVAS_WIDTH / 2, 300);
  ctx.font = '19px Georgia, serif';
  ctx.fillText('Press P or Esc to keep surviving', CANVAS_WIDTH / 2, 348);
  ctx.fillText(`Day ${game.day}  ·  Score ${game.score}`, CANVAS_WIDTH / 2, 384);
  ctx.restore();
}

export function drawGameOverScreen(ctx, game) {
  ctx.save();
  ctx.fillStyle = 'rgba(16, 8, 10, 0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a5c';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('The night took you', CANVAS_WIDTH / 2, 220);
  ctx.fillStyle = '#fff8e7';
  ctx.font = '22px Georgia, serif';
  ctx.fillText(`You survived ${game.day} ${game.day === 1 ? 'day' : 'days'} on the island`, CANVAS_WIDTH / 2, 282);
  ctx.font = '19px Georgia, serif';
  ctx.fillText(`Score ${game.score}  ·  Gathered ${game.stats.gathered}  ·  Built ${game.stats.built}  ·  Wolves driven off ${game.stats.wolvesDown}`, CANVAS_WIDTH / 2, 322);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillText('The ember is still warm. Light it again.', CANVAS_WIDTH / 2, 366);
  const blink = 0.6 + Math.sin(game.animTime * 3) * 0.4;
  ctx.fillStyle = `rgba(255, 224, 138, ${blink})`;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('Press R to try again', CANVAS_WIDTH / 2, 440);
  ctx.restore();
}
