export const DEFAULT_CROSSHAIR = Object.freeze({
  style: 'cross',
  color: '#00f0ff',
  size: 14
});

const STYLES = new Set(['cross', 'dot', 'circle', 'circle-dot']);

export function normalizeCrosshair(value = {}) {
  return {
    style: STYLES.has(value.style) ? value.style : DEFAULT_CROSSHAIR.style,
    color: /^#[0-9a-f]{6}$/i.test(value.color) ? value.color : DEFAULT_CROSSHAIR.color,
    size: Math.max(6, Math.min(30, Number(value.size) || DEFAULT_CROSSHAIR.size))
  };
}

export function drawCrosshair(ctx, x, y, config = DEFAULT_CROSSHAIR) {
  const { style, color, size } = normalizeCrosshair(config);
  const gap = 3;

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.5;

  if (style === 'dot') {
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (style === 'circle' || style === 'circle-dot') {
    ctx.beginPath();
    ctx.arc(x, y, size / 2, 0, Math.PI * 2);
    ctx.stroke();
    if (style === 'circle-dot') {
      ctx.beginPath();
      ctx.arc(x, y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  ctx.beginPath();
  ctx.moveTo(x, y - gap);
  ctx.lineTo(x, y - gap - size);
  ctx.moveTo(x, y + gap);
  ctx.lineTo(x, y + gap + size);
  ctx.moveTo(x - gap, y);
  ctx.lineTo(x - gap - size, y);
  ctx.moveTo(x + gap, y);
  ctx.lineTo(x + gap + size, y);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y, 1, 0, Math.PI * 2);
  ctx.fill();
}
