import { getModeLabel } from './mode-icons.js';
import { DEFAULT_SETUP_PROFILE, normalizeSetupProfile, setupProfileKey } from './setup-profile.js';

const round = (value, decimals = 2) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

const average = (values) => values.length
  ? values.reduce((total, value) => total + value, 0) / values.length
  : 0;

function scenarioDetails(mode, config) {
  const setupProfile = normalizeSetupProfile(config.setupProfile);
  const profileSuffix = setupProfile === DEFAULT_SETUP_PROFILE ? '' : `:p:${setupProfileKey(setupProfile)}`;
  const labelSuffix = setupProfile === DEFAULT_SETUP_PROFILE ? '' : ` · ${setupProfile}`;
  if (mode !== 'custom') {
    return { scenarioKey: `${mode}${profileSuffix}`, scenarioLabel: `${getModeLabel(mode)}${labelSuffix}`, setupProfile };
  }

  const radius = Number(config.targetRadius) || 28;
  const count = Number(config.targetCount) || 3;
  return {
    scenarioKey: `custom:r${radius}:n${count}${profileSuffix}`,
    scenarioLabel: `Personnalisé · ${radius}px · ${count} cible${count > 1 ? 's' : ''}${labelSuffix}`,
    setupProfile
  };
}

export function createSessionSummary(metrics, config = {}, now = new Date()) {
  const duration = Math.max(0.1, Number(metrics.sessionDuration || config.duration) || 1);
  const mode = metrics.mode || config.mode || 'gridshot';
  const scenario = scenarioDetails(mode, config);
  const aimTechnique = metrics.aimTechnique?.available ? metrics.aimTechnique : null;

  return {
    schemaVersion: 4,
    timestamp: now.toISOString(),
    date: now.toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }),
    mode,
    ...scenario,
    duration: round(duration, 1),
    targetRadius: Number(config.targetRadius) || null,
    targetCount: Number(config.targetCount) || null,
    score: Number(metrics.score) || 0,
    scorePerSecond: round((Number(metrics.score) || 0) / duration),
    accuracy: Number(metrics.accuracyRate) || 0,
    trackingAccuracy: Number(metrics.trackingAccuracy) || null,
    hits: Number(metrics.hits) || 0,
    attempts: Number(metrics.totalAttempts) || 0,
    killsPerSecond: Number(metrics.killsPerSecond) || 0,
    distancePx: Number(metrics.totalPixels) || 0,
    avgSpeedPx: Number(metrics.avgSpeedPxSec) || 0,
    techniqueSamples: Number(aimTechnique?.sampleSize) || 0,
    aimDepthKey: aimTechnique?.depthKey || null,
    aimLateralKey: aimTechnique?.lateralKey || null,
    aimHesitationKey: aimTechnique?.hesitationKey || null,
    aimLongitudinalBias: aimTechnique ? Number(aimTechnique.longitudinalBias) : null,
    aimLateralBias: aimTechnique ? Number(aimTechnique.lateralBias) : null,
    aimCorrections: aimTechnique ? Number(aimTechnique.avgCorrections) : null,
    aimHesitationScore: aimTechnique ? Number(aimTechnique.hesitationScore) : null,
    aimInitialDelayMs: aimTechnique ? Number(aimTechnique.avgInitialDelayMs) : null,
    aimSettlingMs: aimTechnique ? Number(aimTechnique.avgSettlingMs) : null,
    aimOvershootRate: aimTechnique ? Number(aimTechnique.overshootRate) : null,
    aimFirstMoveAccuracy: aimTechnique ? Number(aimTechnique.firstMoveAccuracy) : null,
    aimRhythmConsistency: Number.isFinite(aimTechnique?.rhythmConsistency) ? aimTechnique.rhythmConsistency : null,
    reactionMs: mode === 'tracking' ? null : Number(metrics.avgReactionTimeMs) || null,
    efficiency: mode === 'tracking' ? null : Number(metrics.smoothnessEfficiency) || null
  };
}

function analyzeMetric(records, key) {
  const values = records
    .map((record) => record[key])
    .filter((value) => value !== null && value !== undefined)
    .map(Number)
    .filter(Number.isFinite);
  if (values.length < 3) return null;

  const split = Math.max(1, Math.floor(values.length / 2));
  const baseline = average(values.slice(0, split));
  const recent = average(values.slice(split));
  return {
    baseline,
    recent,
    delta: recent - baseline,
    percent: baseline === 0 ? 0 : ((recent - baseline) / Math.abs(baseline)) * 100
  };
}

function classifyPrimary(metric, usesPoints) {
  if (!metric) return 'pending';
  const change = usesPoints ? metric.delta : metric.percent;
  const threshold = usesPoints ? 1.5 : 3;
  if (change >= threshold) return 'up';
  if (change <= -threshold) return 'down';
  return 'stable';
}

function createInsight(label, trends) {
  const signals = [];
  const interpretations = [];
  let balance = 0;

  if (trends.score && Math.abs(trends.score.percent) >= 3) {
    const up = trends.score.percent > 0;
    signals.push(`score/s ${up ? '+' : ''}${round(trends.score.percent, 1)} %`);
    balance += up ? 1 : -1;
  }
  if (trends.accuracy && Math.abs(trends.accuracy.delta) >= 1.5) {
    const up = trends.accuracy.delta > 0;
    signals.push(`précision ${up ? '+' : ''}${round(trends.accuracy.delta, 1)} pts`);
    balance += up ? 1 : -1;
  }
  if (trends.reaction && Math.abs(trends.reaction.percent) >= 4) {
    const faster = trends.reaction.percent < 0;
    signals.push(`réaction ${faster ? '' : '+'}${round(trends.reaction.percent, 1)} %`);
    balance += faster ? 1 : -1;
  }
  if (trends.efficiency && Math.abs(trends.efficiency.delta) >= 1.5) {
    const up = trends.efficiency.delta > 0;
    signals.push(`ligne droite ${up ? '+' : ''}${round(trends.efficiency.delta, 1)} pts`);
    balance += up ? 1 : -1;
  }
  if (trends.corrections && Math.abs(trends.corrections.percent) >= 8) {
    const improved = trends.corrections.delta < 0;
    signals.push(`corrections ${improved ? '' : '+'}${round(trends.corrections.percent, 1)} %`);
    balance += improved ? 1 : -1;
  }
  if (trends.overshoot && Math.abs(trends.overshoot.delta) >= 5) {
    const improved = trends.overshoot.delta < 0;
    signals.push(`dépassements ${improved ? '' : '+'}${round(trends.overshoot.delta, 1)} pts`);
    balance += improved ? 1 : -1;
  }
  if (trends.firstMove && Math.abs(trends.firstMove.delta) >= 4) {
    const improved = trends.firstMove.delta > 0;
    signals.push(`premier geste ${improved ? '+' : ''}${round(trends.firstMove.delta, 1)} pts`);
    balance += improved ? 1 : -1;
  }

  if (signals.length === 0) {
    return { tone: 'stable', text: `${label} : performances récentes globalement stables.` };
  }

  const scoreUp = trends.score?.percent >= 3;
  const scoreDown = trends.score?.percent <= -3;
  const accuracyUp = trends.accuracy?.delta >= 1.5;
  const accuracyDown = trends.accuracy?.delta <= -1.5;
  const reactionFaster = trends.reaction?.percent <= -4;
  const efficiencyDown = trends.efficiency?.delta <= -1.5;

  if (scoreUp && accuracyUp) {
    interpretations.push('progression équilibrée en cadence et en précision');
  } else if (scoreUp && accuracyDown) {
    interpretations.push('la cadence progresse, mais le dernier ajustement perd en précision');
  } else if (scoreDown && accuracyUp) {
    interpretations.push('la précision progresse au prix d’un rythme plus prudent');
  }
  if (reactionFaster && efficiencyDown) {
    interpretations.push('les réactions accélèrent, mais les trajectoires deviennent moins directes');
  }

  return {
    tone: balance > 0 ? 'positive' : balance < 0 ? 'negative' : 'mixed',
    text: `${label} : tendance récente — ${signals.join(', ')}.${interpretations.length ? ` Lecture possible : ${interpretations.join(' ; ')}.` : ''}`
  };
}

export function buildProgressReport(history) {
  const comparable = history
    .filter((record) => record?.schemaVersion >= 2 && record.timestamp && Number.isFinite(Number(record.scorePerSecond)))
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  const groups = new Map();

  comparable.forEach((record) => {
    const key = record.scenarioKey || record.mode;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  });

  const modes = [...groups.values()].map((allRecords) => {
    const records = allRecords.slice(-12);
    const isTracking = records[0].mode === 'tracking';
    const primaryKey = isTracking ? 'accuracy' : 'scorePerSecond';
    const trends = {
      score: analyzeMetric(records, 'scorePerSecond'),
      accuracy: analyzeMetric(records, 'accuracy'),
      reaction: analyzeMetric(records, 'reactionMs'),
      efficiency: analyzeMetric(records, 'efficiency'),
      corrections: analyzeMetric(records, 'aimCorrections'),
      overshoot: analyzeMetric(records, 'aimOvershootRate'),
      firstMove: analyzeMetric(records, 'aimFirstMoveAccuracy')
    };

    return {
      key: records[0].scenarioKey,
      label: records[0].scenarioLabel || getModeLabel(records[0].mode),
      count: allRecords.length,
      primaryLabel: isTracking ? 'Précision de suivi' : 'Score par seconde',
      primaryUnit: isTracking ? '%' : ' pts/s',
      primaryValue: Number(records.at(-1)[primaryKey]),
      values: records.map((record) => Number(record[primaryKey])),
      direction: classifyPrimary(isTracking ? trends.accuracy : trends.score, isTracking),
      trends
    };
  });

  return {
    comparableSessions: comparable.length,
    modes,
    insights: modes
      .filter((mode) => mode.count >= 3)
      .map((mode) => createInsight(mode.label, mode.trends))
  };
}
