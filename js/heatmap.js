/**
 * MouseAim Pro - Heatmap & Trajectory Visualizer (100% Canvas 2D)
 * Renders mouse path traces, flick lines, and impact dispersion graphs.
 */

function getThemePalette() {
  const styles = getComputedStyle(document.documentElement);
  const read = (token, fallback) => styles.getPropertyValue(token).trim() || fallback;
  return {
    primary: read('--target-primary', '#00f0ff'),
    center: read('--target-center', '#ff007b'),
    purple: read('--accent-purple', '#8b5cf6'),
    danger: read('--accent-red', '#ef4444')
  };
}

export class VisualizerEngine {
  /**
   * Render the full mouse path trace and click points on canvas with guaranteed full-view containment
   */
  static renderPathTrace(canvas, pathHistory, arenaWidth, arenaHeight) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const cssWidth = rect.width || canvas.clientWidth || 550;
    const cssHeight = rect.height || canvas.clientHeight || 240;
    const palette = getThemePalette();

    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssWidth, cssHeight);

    if (!pathHistory || pathHistory.length === 0) {
      ctx.font = '12px system-ui';
      ctx.fillStyle = '#6b7280';
      ctx.textAlign = 'center';
      ctx.fillText('Aucun tracé enregistré', cssWidth / 2, cssHeight / 2);
      ctx.restore();
      return;
    }

    // Determine arena bounds
    const arenaW = Number(arenaWidth) > 0 ? Number(arenaWidth) : 1000;
    const arenaH = Number(arenaHeight) > 0 ? Number(arenaHeight) : 580;

    // Calculate containment scaling and centering with padding
    const padding = 12;
    const availW = Math.max(10, cssWidth - padding * 2);
    const availH = Math.max(10, cssHeight - padding * 2);
    const scale = Math.min(availW / arenaW, availH / arenaH);
    const drawW = arenaW * scale;
    const drawH = arenaH * scale;
    const offsetX = padding + (availW - drawW) / 2;
    const offsetY = padding + (availH - drawH) / 2;

    // Draw Arena Container Background & Border
    ctx.fillStyle = 'rgba(5, 7, 12, 0.85)';
    ctx.fillRect(offsetX, offsetY, drawW, drawH);
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(offsetX, offsetY, drawW, drawH);

    // Draw Arena Grid inside bounds
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 1;
    const gridStep = Math.max(20, 50 * scale);
    for (let x = offsetX; x <= offsetX + drawW; x += gridStep) {
      ctx.beginPath();
      ctx.moveTo(x, offsetY);
      ctx.lineTo(x, offsetY + drawH);
      ctx.stroke();
    }
    for (let y = offsetY; y <= offsetY + drawH; y += gridStep) {
      ctx.beginPath();
      ctx.moveTo(offsetX, y);
      ctx.lineTo(offsetX + drawW, y);
      ctx.stroke();
    }

    // Draw Continuous Mouse Trajectory Path
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 0; i < pathHistory.length; i++) {
      const p = pathHistory[i];
      const px = offsetX + p.x * scale;
      const py = offsetY + p.y * scale;

      if (i === 0) {
        ctx.beginPath();
        ctx.moveTo(px, py);
      } else {
        const speed = p.speed || 0;
        if (speed > 1200) {
          ctx.strokeStyle = palette.center;
          ctx.globalAlpha = 0.8;
        } else if (speed > 400) {
          ctx.strokeStyle = palette.purple;
          ctx.globalAlpha = 0.7;
        } else {
          ctx.strokeStyle = palette.primary;
          ctx.globalAlpha = 0.4;
        }
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(px, py);
      }
    }
    ctx.globalAlpha = 1;

    // Render Click Markers & Impacts
    for (const p of pathHistory) {
      if (p.isClick) {
        const px = offsetX + p.x * scale;
        const py = offsetY + p.y * scale;

        ctx.beginPath();
        ctx.arc(px, py, p.isHit ? 4 : 3, 0, Math.PI * 2);
        ctx.fillStyle = p.isHit ? palette.primary : palette.danger;
        ctx.shadowColor = p.isHit ? palette.primary : palette.danger;
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }

    ctx.restore();
  }

  /**
   * Render target center dispersion / Bullseye cluster graph
   */
  static renderDispersion(canvas, shotsHistory) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const cssWidth = rect.width || canvas.clientWidth || 550;
    const cssHeight = rect.height || canvas.clientHeight || 240;
    const palette = getThemePalette();

    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssWidth, cssHeight);

    const centerX = cssWidth / 2;
    const centerY = cssHeight / 2;
    const maxRadius = Math.min(centerX, centerY) * 0.82;
    const targetRadiusPx = maxRadius * 0.55;

    // Concentric Target Rings
    const rings = [
      { r: targetRadiusPx, color: 'rgba(255, 255, 255, 0.18)', fill: 'rgba(255, 255, 255, 0.02)' },
      { r: targetRadiusPx * 0.7, color: 'rgba(255, 255, 255, 0.12)', fill: 'rgba(255, 255, 255, 0.04)' },
      { r: targetRadiusPx * 0.4, color: 'rgba(0, 240, 255, 0.25)', fill: 'rgba(0, 240, 255, 0.06)' },
      { r: targetRadiusPx * 0.18, color: 'rgba(255, 0, 123, 0.4)', fill: 'rgba(255, 0, 123, 0.12)' }
    ];

    for (const ring of rings) {
      ctx.beginPath();
      ctx.arc(centerX, centerY, ring.r, 0, Math.PI * 2);
      ctx.fillStyle = ring.fill;
      ctx.fill();
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Cross axes
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(centerX - maxRadius - 10, centerY);
    ctx.lineTo(centerX + maxRadius + 10, centerY);
    ctx.moveTo(centerX, centerY - maxRadius - 10);
    ctx.lineTo(centerX, centerY + maxRadius + 10);
    ctx.stroke();

    // Bullseye center dot
    ctx.beginPath();
    ctx.arc(centerX, centerY, 3, 0, Math.PI * 2);
    ctx.fillStyle = palette.center;
    ctx.fill();

    if (!shotsHistory || shotsHistory.length === 0) {
      ctx.font = '12px system-ui';
      ctx.fillStyle = '#6b7280';
      ctx.textAlign = 'center';
      ctx.fillText('Aucun impact enregistré', centerX, centerY + maxRadius * 0.6);
      ctx.restore();
      return;
    }

    // Plot normalized shot offsets relative to target center.
    for (const shot of shotsHistory) {
      const targetR = shot.targetRadius || 25;
      const normScale = targetRadiusPx / targetR;

      let offsetX = (shot.x - shot.targetX) * normScale;
      let offsetY = (shot.y - shot.targetY) * normScale;
      const offsetLength = Math.hypot(offsetX, offsetY);
      if (offsetLength > maxRadius) {
        const clampScale = maxRadius / offsetLength;
        offsetX *= clampScale;
        offsetY *= clampScale;
      }

      const shotX = centerX + offsetX;
      const shotY = centerY + offsetY;

      if (shot.isHit === false) {
        const size = 4.5;
        ctx.beginPath();
        ctx.moveTo(shotX - size, shotY - size);
        ctx.lineTo(shotX + size, shotY + size);
        ctx.moveTo(shotX + size, shotY - size);
        ctx.lineTo(shotX - size, shotY + size);
        ctx.strokeStyle = palette.danger;
        ctx.lineWidth = 2;
        ctx.shadowColor = palette.danger;
        ctx.shadowBlur = 5;
        ctx.stroke();
        ctx.shadowBlur = 0;
      } else {
        ctx.beginPath();
        ctx.arc(shotX, shotY, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = shot.isBullseye ? palette.primary : 'rgba(255, 255, 255, 0.8)';
        ctx.shadowColor = shot.isBullseye ? palette.primary : 'transparent';
        ctx.shadowBlur = 6;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }

    ctx.restore();
  }
}
