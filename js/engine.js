import { DEFAULT_CROSSHAIR, drawCrosshair } from './crosshair.js';

/**
 * MouseAim Pro - Canvas Shooting Game Engine
 * High-performance 60-240 FPS game loop supporting Flicking, Tracking, Reflex, Microshot & Custom modes.
 */

export function getTargetCurrentRadius(target, timestamp) {
  if (!(target.lifetime > 0)) return target.radius;
  const elapsedRatio = Math.max(0, Math.min(1, (timestamp - target.spawnTime) / (target.lifetime * 1000)));
  const remainingRatio = 1 - elapsedRatio;
  return Math.max(6, target.radius * remainingRatio);
}

export function calculateTimeRemaining(roundEndTime, timestamp) {
  return Math.max(0, (roundEndTime - timestamp) / 1000);
}

export function calculateTrackingAccuracy(trackingTimeMs, trackingTotalTimeMs) {
  return trackingTotalTimeMs > 0 ? Math.round((trackingTimeMs / trackingTotalTimeMs) * 1000) / 10 : 0;
}

export class GameEngine {
  constructor(canvas, soundEngine, telemetryEngine, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sound = soundEngine;
    this.telemetry = telemetryEngine;

    this.mode = options.mode || 'gridshot';
    this.duration = options.duration || 30; // seconds
    this.targetRadius = options.targetRadius || 28;
    this.targetCount = options.targetCount || 3;
    this.targetLifetime = options.targetLifetime || 0; // 0 = infinite until hit
    this.crosshair = options.crosshair || { ...DEFAULT_CROSSHAIR };
    this.palette = options.palette || { target: '#00f0ff', center: '#ff007b', success: '#10b981' };

    this.targets = [];
    this.particles = [];
    
    this.isPlaying = false;
    this.isPaused = false;
    this.timeRemaining = this.duration;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;

    this.mouseX = 0;
    this.mouseY = 0;
    this.lastPointerClientX = null;
    this.lastPointerClientY = null;
    this.trackingTimeMs = 0;
    this.trackingTotalTimeMs = 0;

    this.lastFrameTime = 0;
    this.animationFrameId = null;
    this.roundEndTime = null;

    this.onStateChange = null; // Callback for state updates
    this.onTick = null; // Callback for live timer/HUD
    this.onGameOver = null; // Callback when round ends

    this.initCanvasSize();
    this.bindEvents();
  }

  initCanvasSize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = window.devicePixelRatio || 1;
    this.width = rect.width;
    this.height = rect.height;
    this.canvasLeft = rect.left;
    this.canvasTop = rect.top;
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
    return rect;
  }

  resize() {
    const previousWidth = this.width;
    const previousHeight = this.height;
    const previousLeft = this.canvasLeft;
    const previousTop = this.canvasTop;
    const rect = this.initCanvasSize();

    if (!this.isPlaying || !(previousWidth > 0) || !(previousHeight > 0) || !(this.width > 0) || !(this.height > 0)) return;

    const scaleX = this.width / previousWidth;
    const scaleY = this.height / previousHeight;
    const sizeChanged = scaleX !== 1 || scaleY !== 1;
    const positionChanged = rect.left !== previousLeft || rect.top !== previousTop;
    if (!sizeChanged && !positionChanged) return;

    if (sizeChanged) {
      for (const target of this.targets) {
        target.x *= scaleX;
        target.y *= scaleY;
      }
      for (const particle of this.particles) {
        particle.x *= scaleX;
        particle.y *= scaleY;
      }
    }

    const scaledMouseX = this.mouseX * scaleX;
    const scaledMouseY = this.mouseY * scaleY;
    this.mouseX = Number.isFinite(this.lastPointerClientX)
      ? Math.max(0, Math.min(this.width, this.lastPointerClientX - rect.left))
      : scaledMouseX;
    this.mouseY = Number.isFinite(this.lastPointerClientY)
      ? Math.max(0, Math.min(this.height, this.lastPointerClientY - rect.top))
      : scaledMouseY;

    this.telemetry.remapCoordinateSpace(scaleX, scaleY, { x: this.mouseX, y: this.mouseY });
    for (const target of this.targets) {
      target.trajectoryStartPos = { x: this.mouseX, y: this.mouseY };
      target.trajectoryStartPixels = this.telemetry.totalPixels;
    }
  }

  bindEvents() {
    window.addEventListener('resize', () => this.resize());

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.lastPointerClientX = e.clientX;
      this.lastPointerClientY = e.clientY;
      this.mouseX = e.clientX - rect.left;
      this.mouseY = e.clientY - rect.top;

      if (this.isPlaying && !this.isPaused) {
        this.telemetry.recordMove(this.mouseX, this.mouseY, performance.now());
      }
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return; // Only left click
      if (!this.isPlaying || this.isPaused) return;

      const rect = this.canvas.getBoundingClientRect();
      this.lastPointerClientX = e.clientX;
      this.lastPointerClientY = e.clientY;
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;
      const now = performance.now();

      this.processShot(clickX, clickY, now);
    });
  }

  configure(options) {
    if (options.mode) this.mode = options.mode;
    if (options.duration !== undefined) this.duration = options.duration;
    if (options.targetRadius !== undefined) this.targetRadius = options.targetRadius;
    if (options.targetCount !== undefined) this.targetCount = options.targetCount;
    if (options.targetLifetime !== undefined) this.targetLifetime = options.targetLifetime;
    if (options.crosshair) this.crosshair = { ...this.crosshair, ...options.crosshair };
    if (options.palette) this.palette = { ...this.palette, ...options.palette };

    // Set presets based on mode
    if (this.mode === 'gridshot') {
      this.targetCount = 3;
      this.targetRadius = 26;
      this.targetLifetime = 0;
    } else if (this.mode === 'tracking') {
      this.targetCount = 1;
      this.targetRadius = 32;
      this.targetLifetime = 0;
    } else if (this.mode === 'reflex') {
      this.targetCount = 1;
      this.targetRadius = 30;
      this.targetLifetime = 1.3; // 1.3s max
    } else if (this.mode === 'microshot') {
      this.targetCount = 3;
      this.targetRadius = 14;
      this.targetLifetime = 0;
    }
  }

  start() {
    this.resize();
    this.isPlaying = true;
    this.isPaused = false;
    this.timeRemaining = this.duration;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.targets = [];
    this.particles = [];
    this.trackingTimeMs = 0;
    this.trackingTotalTimeMs = 0;

    const startTime = performance.now();
    this.telemetry.reset();
    this.telemetry.recordMove(this.mouseX, this.mouseY, startTime);
    this.spawnInitialTargets();

    this.lastFrameTime = startTime;
    this.roundStartTime = startTime;
    this.roundEndTime = startTime + this.duration * 1000;

    if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
    this.loop(this.lastFrameTime);

    if (this.onStateChange) this.onStateChange('playing');
  }

  stop() {
    this.isPlaying = false;
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    this.sound.playGameOver();
    
    if (this.onGameOver) {
      const metrics = this.telemetry.getMetrics(this.duration - this.timeRemaining);
      metrics.score = Math.round(this.score);
      metrics.maxCombo = this.maxCombo;
      metrics.mode = this.mode;
      metrics.arenaWidth = this.width;
      metrics.arenaHeight = this.height;
      if (this.mode === 'tracking') {
        metrics.trackingAccuracy = calculateTrackingAccuracy(this.trackingTimeMs, this.trackingTotalTimeMs);
        metrics.accuracyRate = metrics.trackingAccuracy;
      }
      this.onGameOver(metrics);
    }
  }

  abort() {
    this.isPlaying = false;
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    if (this.onStateChange) this.onStateChange('aborted');
  }

  spawnInitialTargets() {
    for (let i = 0; i < this.targetCount; i++) {
      this.spawnTarget();
    }
  }

  spawnTarget() {
    const margin = this.targetRadius + 30;
    const minX = margin;
    const maxX = Math.max(minX + 50, this.width - margin);
    const minY = margin;
    const maxY = Math.max(minY + 50, this.height - margin);

    let x = minX + Math.random() * (maxX - minX);
    let y = minY + Math.random() * (maxY - minY);

    // Microshot mode clusters closer towards middle
    if (this.mode === 'microshot') {
      const centerX = this.width / 2;
      const centerY = this.height / 2;
      const spread = Math.min(this.width, this.height) * 0.35;
      x = centerX + (Math.random() - 0.5) * spread;
      y = centerY + (Math.random() - 0.5) * spread;
    }

    const now = performance.now();
    const trajectory = this.telemetry.notifyTargetSpawned(x, y);
    const target = {
      id: Math.random().toString(36).substr(2, 9),
      x,
      y,
      radius: this.targetRadius,
      spawnTime: now,
      lifetime: this.targetLifetime,
      // For tracking physics
      vx: (Math.random() - 0.5) * 350,
      vy: (Math.random() - 0.5) * 350,
      color: this.palette.target,
      isHovered: false,
      ...trajectory
    };

    this.targets.push(target);
  }

  processShot(clickX, clickY, timestamp) {
    if (this.mode === 'tracking') return;

    let hitIndex = -1;
    let hitTarget = null;
    let hitRadius = null;
    let nearestTarget = null;
    let nearestRadius = null;
    let nearestDistance = Infinity;

    // Check hit against targets
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      const dist = Math.hypot(clickX - t.x, clickY - t.y);
      const candidateRadius = getTargetCurrentRadius(t, timestamp);
      if (dist < nearestDistance) {
        nearestTarget = t;
        nearestRadius = candidateRadius;
        nearestDistance = dist;
      }
      if (dist <= candidateRadius) {
        hitIndex = i;
        hitTarget = t;
        hitRadius = candidateRadius;
        break;
      }
    }

    if (hitIndex !== -1 && hitTarget) {
      // Hit!
      const distFromCenter = Math.hypot(clickX - hitTarget.x, clickY - hitTarget.y);
      const isBullseye = distFromCenter <= (hitRadius * 0.35);

      this.combo++;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;

      const comboMultiplier = Math.min(3.0, 1 + Math.floor(this.combo / 5) * 0.25);
      const basePoints = isBullseye ? 150 : 100;
      this.score += basePoints * comboMultiplier;

      if (isBullseye) {
        this.sound.playBullseye();
      } else {
        const pitch = Math.min(1.6, 1.0 + (this.combo * 0.03));
        this.sound.playHit(pitch);
      }

      this.createHitParticles(clickX, clickY, isBullseye);

      this.telemetry.recordShot({
        isHit: true,
        clickX,
        clickY,
        targetX: hitTarget.x,
        targetY: hitTarget.y,
        targetRadius: hitRadius,
        spawnTime: hitTarget.spawnTime,
        hitTime: timestamp,
        trajectoryStartPos: hitTarget.trajectoryStartPos,
        trajectoryStartPixels: hitTarget.trajectoryStartPixels
      });

      // Remove target and respawn
      this.targets.splice(hitIndex, 1);
      this.spawnTarget();
    } else {
      // Miss!
      this.combo = 0;
      this.sound.playMiss();
      this.telemetry.recordShot({
        isHit: false,
        clickX,
        clickY,
        targetX: nearestTarget?.x,
        targetY: nearestTarget?.y,
        targetRadius: nearestRadius,
        hitTime: timestamp
      });
    }
  }

  createHitParticles(x, y, isBullseye) {
    const count = isBullseye ? 16 : 10;
    const baseColor = isBullseye ? this.palette.target : this.palette.center;

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = 100 + Math.random() * 250;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2 + Math.random() * 3,
        alpha: 1.0,
        decay: 2.5 + Math.random() * 1.5,
        color: baseColor
      });
    }

    // Expanding shockwave ring
    this.particles.push({
      x,
      y,
      isRing: true,
      radius: 5,
      maxRadius: 35,
      growth: 90,
      alpha: 0.9,
      decay: 2.5,
      color: baseColor
    });
  }

  loop(timestamp) {
    if (!this.isPlaying) return;

    const dt = Math.min(0.1, (timestamp - this.lastFrameTime) / 1000);
    this.lastFrameTime = timestamp;

    if (!this.isPaused) {
      this.update(dt, timestamp);
    }

    this.render();

    if (this.timeRemaining <= 0) {
      this.stop();
      return;
    }

    this.animationFrameId = requestAnimationFrame((t) => this.loop(t));
  }

  update(dt, timestamp) {
    // Use an absolute deadline so background-tab throttling cannot extend a round.
    this.timeRemaining = calculateTimeRemaining(this.roundEndTime, timestamp);

    // Tracking mode mechanics
    if (this.mode === 'tracking' && this.targets.length > 0) {
      this.trackingTotalTimeMs += dt * 1000;
      const t = this.targets[0];
      const dist = Math.hypot(this.mouseX - t.x, this.mouseY - t.y);

      if (dist <= t.radius) {
        this.trackingTimeMs += dt * 1000;
        this.score += 50 * dt;
        t.isHovered = true;
        if (Math.random() < Math.min(1, 12 * dt)) {
          this.createHitParticles(this.mouseX, this.mouseY, false);
        }
      } else {
        t.isHovered = false;
      }
    }

    // Target Physics & Lifetime
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];

      // Tracking target movement & smooth bouncing
      if (this.mode === 'tracking') {
        t.x += t.vx * dt;
        t.y += t.vy * dt;

        // Wall collisions
        const margin = t.radius + 10;
        if (t.x < margin) { t.x = margin; t.vx *= -1; }
        if (t.x > this.width - margin) { t.x = this.width - margin; t.vx *= -1; }
        if (t.y < margin) { t.y = margin; t.vy *= -1; }
        if (t.y > this.height - margin) { t.y = this.height - margin; t.vy *= -1; }

        // Subtle random directional drift
        t.vx += (Math.random() - 0.5) * 120 * dt;
        t.vy += (Math.random() - 0.5) * 120 * dt;
        // Clamp velocity
        const speed = Math.hypot(t.vx, t.vy);
        if (speed > 400) {
          t.vx = (t.vx / speed) * 400;
          t.vy = (t.vy / speed) * 400;
        }
      }

      // Reflex mode expiration
      if (t.lifetime > 0) {
        const elapsed = (timestamp - t.spawnTime) / 1000;
        if (elapsed >= t.lifetime) {
          // Expired target counts as a missed opportunity
          this.combo = 0;
          this.sound.playMiss();
          this.telemetry.recordExpiredTarget();
          this.targets.splice(i, 1);
          this.spawnTarget();
        }
      }
    }

    // Particles update
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.alpha -= p.decay * dt;
      if (p.alpha <= 0) {
        this.particles.splice(i, 1);
        continue;
      }

      if (p.isRing) {
        p.radius += p.growth * dt;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
      }
    }

    // Live Tick Callback
    if (this.onTick) {
      const telemetryMetrics = this.telemetry.getMetrics(this.duration - this.timeRemaining);
      if (this.mode === 'tracking') {
        telemetryMetrics.trackingAccuracy = calculateTrackingAccuracy(this.trackingTimeMs, this.trackingTotalTimeMs);
        telemetryMetrics.accuracyRate = telemetryMetrics.trackingAccuracy;
      }
      this.onTick({
        timeRemaining: Math.ceil(this.timeRemaining),
        score: Math.round(this.score),
        combo: this.combo,
        telemetry: telemetryMetrics
      });
    }
  }

  render() {
    const ctx = this.ctx;
    const dpr = this.dpr;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, this.width, this.height);

    // Subtle Arena Grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    const gridSize = 40;
    for (let x = 0; x < this.width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }
    for (let y = 0; y < this.height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }

    // Render Targets
    for (const t of this.targets) {
      this.renderTarget(t);
    }

    // Render Hit Particles
    for (const p of this.particles) {
      if (p.isRing) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.stroke();
        ctx.globalAlpha = 1.0;
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fill();
        ctx.globalAlpha = 1.0;
      }
    }

    // Render Custom Crosshair
    this.renderCrosshair(this.mouseX, this.mouseY);

    ctx.restore();
  }

  renderTarget(t) {
    const ctx = this.ctx;
    const now = performance.now();

    // Scale down for reflex shrinking animation
    const currentRadius = getTargetCurrentRadius(t, now);

    // Target Outer Glow
    ctx.shadowColor = t.isHovered ? this.palette.success : this.palette.target;
    ctx.shadowBlur = 14;

    // Outer Target Circle
    ctx.beginPath();
    ctx.arc(t.x, t.y, currentRadius, 0, Math.PI * 2);
    ctx.fillStyle = t.isHovered ? this.palette.success : this.palette.target;
    ctx.globalAlpha = 0.18;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = t.isHovered ? this.palette.success : this.palette.target;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Inner Bullseye Ring
    const bullseyeRadius = currentRadius * 0.35;
    ctx.beginPath();
    ctx.arc(t.x, t.y, bullseyeRadius, 0, Math.PI * 2);
    ctx.fillStyle = this.palette.center;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Center micro dot
    ctx.beginPath();
    ctx.arc(t.x, t.y, 2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  renderCrosshair(x, y) {
    drawCrosshair(this.ctx, x, y, this.crosshair);
  }
}
