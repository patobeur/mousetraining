import { analyzeShotTechnique, summarizeAimTechnique } from './aim-analysis.js';

/**
 * MouseAim Pro - Mouse Telemetry Engine
 * Calculates pixel distance, velocity, smoothness,
 * trajectory straightness efficiency, and reaction times.
 */

export class TelemetryEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.totalPixels = 0;
    this.totalDurationSeconds = 0;
    this.maxSpeedPxSec = 0;
    this.speedSamples = []; // { time, speedPxSec }
    
    this.pathHistory = []; // Array of { x, y, time, isClick, isHit }
    this.shotsHistory = []; // Hit and miss positions relative to their target
    
    this.totalShots = 0;
    this.hits = 0;
    this.misses = 0;
    this.expiredTargets = 0;
    this.bullseyes = 0;
    
    this.reactionTimes = []; // Array of ms
    this.efficiencyRatios = []; // Array of %
    
    this.lastPosition = null;
    this.lastTimestamp = null;
    this.currentInstantSpeedPx = 0;
    this.lastShotPathIndex = 0;
  }

  /** Keep recorded paths aligned when the arena changes dimensions mid-session. */
  remapCoordinateSpace(scaleX, scaleY, currentPosition) {
    if (!(scaleX > 0) || !(scaleY > 0)) return;

    for (const point of this.pathHistory) {
      point.x *= scaleX;
      point.y *= scaleY;
    }

    if (currentPosition && Number.isFinite(currentPosition.x) && Number.isFinite(currentPosition.y)) {
      this.lastPosition = { ...currentPosition };
    } else if (this.lastPosition) {
      this.lastPosition.x *= scaleX;
      this.lastPosition.y *= scaleY;
    }

    // Resizing is layout activity, not mouse travel: never count the jump.
    this.lastTimestamp = null;
    this.currentInstantSpeedPx = 0;
  }

  /**
   * Called on every mouse movement
   */
  recordMove(x, y, timestamp) {
    if (!this.lastPosition || !this.lastTimestamp) {
      this.lastPosition = { x, y };
      this.lastTimestamp = timestamp;
      this.pathHistory.push({ x, y, time: timestamp, speed: 0 });
      return;
    }

    const dt = (timestamp - this.lastTimestamp) / 1000; // in seconds
    if (dt <= 0) return;

    const dx = x - this.lastPosition.x;
    const dy = y - this.lastPosition.y;
    const dist = Math.hypot(dx, dy);

    this.totalPixels += dist;
    // Instantaneous speed
    const currentSpeed = dist / dt;
    this.currentInstantSpeedPx = currentSpeed;
    if (currentSpeed > this.maxSpeedPxSec && currentSpeed < 20000) { // filter out teleport artifacts
      this.maxSpeedPxSec = currentSpeed;
    }

    // Keep history sampled (limit memory growth for long sessions)
    if (this.pathHistory.length < 15000) {
      this.pathHistory.push({ x, y, time: timestamp, speed: currentSpeed });
    }

    this.lastPosition = { x, y };
    this.lastTimestamp = timestamp;
  }

  /**
   * Called when a target appears to begin measuring reaction time and segment trajectory
   */
  notifyTargetSpawned(targetX, targetY) {
    return {
      trajectoryStartPos: this.lastPosition ? { ...this.lastPosition } : null,
      trajectoryStartPixels: this.totalPixels
    };
  }

  /**
   * Record a shot event (hit or miss)
   */
  recordShot({ isHit, clickX, clickY, targetX, targetY, targetRadius = 20, spawnTime, hitTime, trajectoryStartPos, trajectoryStartPixels }) {
    this.totalShots++;
    const shotTime = hitTime || performance.now();
    const technique = analyzeShotTechnique({
      path: this.pathHistory.slice(this.lastShotPathIndex),
      clickX,
      clickY,
      targetX,
      targetY,
      targetRadius,
      timestamp: shotTime
    });
    
    if (isHit) {
      this.hits++;
      const distFromCenter = Math.hypot(clickX - targetX, clickY - targetY);
      const isBullseye = distFromCenter <= (targetRadius * 0.35);
      if (isBullseye) {
        this.bullseyes++;
      }

      // Reaction Time
      let reactionTimeMs = 0;
      if (spawnTime && hitTime) {
        reactionTimeMs = Math.max(1, hitTime - spawnTime);
        this.reactionTimes.push(reactionTimeMs);
      }

      // Trajectory Efficiency (Straightness)
      let efficiency = 100;
      if (trajectoryStartPos && Number.isFinite(trajectoryStartPixels)) {
        const idealDist = Math.hypot(targetX - trajectoryStartPos.x, targetY - trajectoryStartPos.y);
        const actualDist = Math.max(idealDist, this.totalPixels - trajectoryStartPixels);
        if (idealDist > 15) {
          efficiency = Math.min(100, Math.max(5, (idealDist / actualDist) * 100));
          this.efficiencyRatios.push(efficiency);
        }
      }

      this.shotsHistory.push({
        x: clickX,
        y: clickY,
        targetX,
        targetY,
        targetRadius,
        distFromCenter,
        isHit: true,
        isBullseye,
        time: shotTime,
        technique,
        reactionTimeMs,
        efficiency
      });

    } else {
      this.misses++;
      if ([clickX, clickY, targetX, targetY].every(Number.isFinite)) {
        this.shotsHistory.push({
          x: clickX,
          y: clickY,
          targetX,
          targetY,
          targetRadius,
          distFromCenter: Math.hypot(clickX - targetX, clickY - targetY),
          isHit: false,
          isBullseye: false,
          time: shotTime,
          technique
        });
      }
    }

    this.pathHistory.push({
      x: clickX,
      y: clickY,
      time: shotTime,
      isClick: true,
      isHit: isHit
    });
    this.lastShotPathIndex = this.pathHistory.length - 1;
  }

  recordExpiredTarget() {
    this.expiredTargets++;
    this.misses++;
  }

  /**
   * Summary Statistics
   */
  getMetrics(sessionDurationSeconds = 0) {
    const duration = sessionDurationSeconds || (this.pathHistory.length > 1 
      ? (this.pathHistory[this.pathHistory.length - 1].time - this.pathHistory[0].time) / 1000 
      : 1);

    const validDuration = Math.max(0.1, duration);
    const avgSpeedPxSec = this.totalPixels / validDuration;

    const totalAttempts = this.totalShots + this.expiredTargets;
    const accuracyRate = totalAttempts > 0 ? (this.hits / totalAttempts) * 100 : 0;
    const bullseyeRate = this.hits > 0 ? (this.bullseyes / this.hits) * 100 : 0;

    const avgReactionTime = this.reactionTimes.length > 0
      ? this.reactionTimes.reduce((a, b) => a + b, 0) / this.reactionTimes.length
      : 0;

    const bestReactionTime = this.reactionTimes.length > 0
      ? Math.min(...this.reactionTimes)
      : 0;

    const avgEfficiency = this.efficiencyRatios.length > 0
      ? this.efficiencyRatios.reduce((a, b) => a + b, 0) / this.efficiencyRatios.length
      : 100;

    const killsPerSecond = validDuration > 0 ? this.hits / validDuration : 0;

    return {
      totalShots: this.totalShots,
      totalAttempts,
      expiredTargets: this.expiredTargets,
      hits: this.hits,
      misses: this.misses,
      bullseyes: this.bullseyes,
      accuracyRate: Math.round(accuracyRate * 10) / 10,
      bullseyeRate: Math.round(bullseyeRate * 10) / 10,
      
      // Distances
      totalPixels: Math.round(this.totalPixels),

      // Speeds
      currentSpeedPx: Math.round(this.currentInstantSpeedPx),
      avgSpeedPxSec: Math.round(avgSpeedPxSec),
      maxSpeedPxSec: Math.round(this.maxSpeedPxSec),

      // Bio & Aiming Dynamics
      avgReactionTimeMs: Math.round(avgReactionTime),
      bestReactionTimeMs: Math.round(bestReactionTime),
      smoothnessEfficiency: Math.round(avgEfficiency * 10) / 10,
      killsPerSecond: Math.round(killsPerSecond * 100) / 100,
      
      sessionDuration: Math.round(validDuration * 10) / 10,
      pathHistory: this.pathHistory,
      shotsHistory: this.shotsHistory,
      aimTechnique: summarizeAimTechnique(this.shotsHistory)
    };
  }
}
