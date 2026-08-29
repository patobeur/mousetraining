const round = (value, decimals = 1) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

const average = (values) => values.length
  ? values.reduce((total, value) => total + value, 0) / values.length
  : 0;

function meaningfulSegments(points, minimumDistance) {
  const segments = [];
  for (let index = 1; index < points.length; index++) {
    const dx = points[index].x - points[index - 1].x;
    const dy = points[index].y - points[index - 1].y;
    const length = Math.hypot(dx, dy);
    if (length >= minimumDistance) segments.push({ dx, dy, length, endIndex: index });
  }
  return segments;
}

/** Analyze one motor action between the previous click and the current target. */
export function analyzeShotTechnique({ path, clickX, clickY, targetX, targetY, targetRadius = 20, timestamp }) {
  if (![clickX, clickY, targetX, targetY, targetRadius].every(Number.isFinite) || !(targetRadius > 0)) return null;
  const points = Array.isArray(path) ? path.filter((point) => Number.isFinite(point?.x) && Number.isFinite(point?.y)) : [];
  const start = points[0];
  if (!start) return null;

  const targetDx = targetX - start.x;
  const targetDy = targetY - start.y;
  const targetDistance = Math.hypot(targetDx, targetDy);
  if (targetDistance < Math.max(4, targetRadius * 0.35)) return null;

  const ux = targetDx / targetDistance;
  const uy = targetDy / targetDistance;
  const lateralX = -uy;
  const lateralY = ux;
  const errorX = clickX - targetX;
  const errorY = clickY - targetY;
  const longitudinalError = errorX * ux + errorY * uy;
  const lateralError = errorX * lateralX + errorY * lateralY;

  const endTime = Number.isFinite(timestamp) ? timestamp : points.at(-1)?.time;
  const trajectory = [...points];
  const last = trajectory.at(-1);
  if (!last || last.x !== clickX || last.y !== clickY) trajectory.push({ x: clickX, y: clickY, time: endTime });

  let pauseMs = 0;
  for (let index = 1; index < trajectory.length; index++) {
    const gap = Number(trajectory[index].time) - Number(trajectory[index - 1].time);
    if (Number.isFinite(gap) && gap > 120) pauseMs += gap - 120;
  }

  const minimumSegment = Math.max(2, targetRadius * 0.08);
  const segments = meaningfulSegments(trajectory, minimumSegment);
  let corrections = 0;
  for (let index = 1; index < segments.length; index++) {
    const previous = segments[index - 1];
    const current = segments[index];
    const cosine = (previous.dx * current.dx + previous.dy * current.dy) / (previous.length * current.length);
    if (cosine < Math.cos(Math.PI / 5)) corrections++;
  }

  const firstSegment = segments[0];
  const firstMoveAngle = firstSegment
    ? Math.acos(Math.max(-1, Math.min(1, (firstSegment.dx * ux + firstSegment.dy * uy) / firstSegment.length))) * 180 / Math.PI
    : 180;

  let maximumProgress = 0;
  let firstEntryTime = null;
  for (const point of trajectory) {
    const fromStartX = point.x - start.x;
    const fromStartY = point.y - start.y;
    maximumProgress = Math.max(maximumProgress, fromStartX * ux + fromStartY * uy);
    if (firstEntryTime === null && Math.hypot(point.x - targetX, point.y - targetY) <= targetRadius && Number.isFinite(point.time)) {
      firstEntryTime = Number(point.time);
    }
  }

  const startTime = Number(start.time);
  const firstMoveTime = segments[0] ? Number(trajectory[segments[0].endIndex]?.time) : NaN;
  const initialDelayMs = Number.isFinite(firstMoveTime) && Number.isFinite(startTime) ? Math.max(0, firstMoveTime - startTime) : 0;
  const settlingMs = firstEntryTime !== null && Number.isFinite(endTime) ? Math.max(0, endTime - firstEntryTime) : 0;

  return {
    longitudinalErrorRadii: round(longitudinalError / targetRadius, 3),
    lateralErrorRadii: round(lateralError / targetRadius, 3),
    corrections,
    pauseMs: Math.round(pauseMs),
    initialDelayMs: Math.round(initialDelayMs),
    settlingMs: Math.round(settlingMs),
    firstMoveAngle: round(firstMoveAngle),
    overshot: maximumProgress > targetDistance + targetRadius * 0.25
  };
}

export function summarizeAimTechnique(shotsHistory) {
  const shots = (Array.isArray(shotsHistory) ? shotsHistory : []).filter((shot) => shot?.technique);
  if (shots.length === 0) return { available: false, sampleSize: 0, confidence: 'none' };

  const techniques = shots.map((shot) => shot.technique);
  const longitudinalBias = average(techniques.map((item) => item.longitudinalErrorRadii));
  const lateralBias = average(techniques.map((item) => item.lateralErrorRadii));
  const avgCorrections = average(techniques.map((item) => item.corrections));
  const avgPauseMs = average(techniques.map((item) => item.pauseMs));
  const avgSettlingMs = average(techniques.map((item) => item.settlingMs));
  const avgInitialDelayMs = average(techniques.map((item) => item.initialDelayMs));
  const firstMoveAccuracy = Math.max(0, 100 - average(techniques.map((item) => Math.min(90, item.firstMoveAngle))) / 90 * 100);
  const overshootRate = techniques.filter((item) => item.overshot).length / techniques.length * 100;
  const hesitationScore = avgCorrections + avgPauseMs / 180 + avgSettlingMs / 240;

  const shotTimes = shots.map((shot) => Number(shot.time)).filter(Number.isFinite);
  const intervals = shotTimes.slice(1).map((time, index) => time - shotTimes[index]).filter((value) => value > 0);
  const intervalAverage = average(intervals);
  const intervalDeviation = intervals.length > 1
    ? Math.sqrt(average(intervals.map((value) => (value - intervalAverage) ** 2)))
    : 0;
  const rhythmConsistency = intervals.length > 1 && intervalAverage > 0
    ? Math.max(0, 100 - intervalDeviation / intervalAverage * 100)
    : null;

  const depthKey = longitudinalBias > 0.18 ? 'too-far' : longitudinalBias < -0.18 ? 'too-short' : 'balanced';
  const lateralKey = lateralBias > 0.18 ? 'right' : lateralBias < -0.18 ? 'left' : 'centered';
  const hesitationKey = hesitationScore >= 1.8 ? 'high' : hesitationScore >= 0.8 ? 'moderate' : 'low';
  const confidence = shots.length >= 20 ? 'high' : shots.length >= 8 ? 'medium' : 'low';

  return {
    available: true,
    sampleSize: shots.length,
    confidence,
    depthKey,
    lateralKey,
    hesitationKey,
    longitudinalBias: round(longitudinalBias, 2),
    lateralBias: round(lateralBias, 2),
    avgCorrections: round(avgCorrections, 2),
    avgPauseMs: Math.round(avgPauseMs),
    avgSettlingMs: Math.round(avgSettlingMs),
    avgInitialDelayMs: Math.round(avgInitialDelayMs),
    hesitationScore: round(hesitationScore, 2),
    overshootRate: round(overshootRate),
    firstMoveAccuracy: round(firstMoveAccuracy),
    rhythmConsistency: rhythmConsistency === null ? null : round(rhythmConsistency)
  };
}
