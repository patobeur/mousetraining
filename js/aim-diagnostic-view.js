const DEPTH_LABELS = Object.freeze({
  'too-short': 'Trop court',
  balanced: 'Équilibré',
  'too-far': 'Trop loin'
});

const LATERAL_LABELS = Object.freeze({
  left: 'Biais à gauche',
  centered: 'Centré',
  right: 'Biais à droite'
});

const HESITATION_LABELS = Object.freeze({
  low: 'Faible',
  moderate: 'Modérée',
  high: 'Forte'
});

const CONFIDENCE_LABELS = Object.freeze({
  none: 'Non disponible',
  low: 'Confiance faible',
  medium: 'Confiance moyenne',
  high: 'Confiance élevée'
});

export class AimDiagnosticView {
  constructor(root) {
    this.root = root;
    this.fields = new Map(
      [...(root?.querySelectorAll('[data-aim-field]') || [])]
        .map((element) => [element.dataset.aimField, element])
    );
    this.insights = root?.querySelector('[data-aim-insights]');
    this.confidence = root?.querySelector('[data-aim-confidence]');
  }

  setField(name, value) {
    const field = this.fields.get(name);
    if (field) field.textContent = value;
  }

  addInsight(text, tone = 'neutral') {
    if (!this.insights) return;
    const item = document.createElement('li');
    item.className = `aim-insight aim-insight-${tone}`;
    item.textContent = text;
    this.insights.appendChild(item);
  }

  render(summary, mode) {
    if (!this.root) return;
    this.insights?.replaceChildren();

    if (mode === 'tracking' || !summary?.available) {
      this.root.dataset.diagnosticState = 'unavailable';
      this.setField('depth', '—');
      this.setField('lateral', '—');
      this.setField('hesitation', '—');
      this.setField('corrections', '—');
      this.setField('initialDelay', '—');
      this.setField('settling', '—');
      this.setField('firstMove', '—');
      this.setField('overshoot', '—');
      this.setField('rhythm', '—');
      if (this.confidence) this.confidence.textContent = mode === 'tracking' ? 'Analyse réservée aux modes de tir' : 'Pas assez de tirs analysables';
      this.addInsight(mode === 'tracking'
        ? 'Le Tracking utilise le temps sur cible et la fluidité continue ; les diagnostics de clic ne s’y appliquent pas.'
        : 'Effectue quelques tirs supplémentaires pour produire un diagnostic du geste.');
      return;
    }

    this.root.dataset.diagnosticState = summary.confidence;
    this.setField('depth', DEPTH_LABELS[summary.depthKey]);
    this.setField('lateral', LATERAL_LABELS[summary.lateralKey]);
    this.setField('hesitation', HESITATION_LABELS[summary.hesitationKey]);
    this.setField('corrections', `${summary.avgCorrections.toLocaleString()} / tir`);
    this.setField('initialDelay', `${summary.avgInitialDelayMs.toLocaleString()} ms`);
    this.setField('settling', `${summary.avgSettlingMs.toLocaleString()} ms`);
    this.setField('firstMove', `${summary.firstMoveAccuracy.toLocaleString()}%`);
    this.setField('overshoot', `${summary.overshootRate.toLocaleString()}%`);
    this.setField('rhythm', summary.rhythmConsistency === null ? '—' : `${summary.rhythmConsistency.toLocaleString()}%`);
    if (this.confidence) this.confidence.textContent = `${CONFIDENCE_LABELS[summary.confidence]} · ${summary.sampleSize} tirs`;

    if (summary.depthKey === 'too-far') this.addInsight('Les clics terminent souvent après le centre dans l’axe d’approche.', 'warning');
    else if (summary.depthKey === 'too-short') this.addInsight('Les clics terminent souvent avant le centre dans l’axe d’approche.', 'warning');
    else this.addInsight('La profondeur des clics est globalement équilibrée autour du centre.', 'positive');

    if (summary.lateralKey !== 'centered') this.addInsight(`Un biais latéral vers la ${summary.lateralKey === 'left' ? 'gauche' : 'droite'} apparaît sur cette session.`, 'warning');
    if (summary.hesitationKey === 'high') this.addInsight('Plusieurs pauses ou corrections apparaissent avant le clic ; teste un geste plus continu.', 'warning');
    else if (summary.hesitationKey === 'low') this.addInsight('Le geste montre peu de pauses et de corrections visibles.', 'positive');
    if (summary.overshootRate >= 30) this.addInsight(`${summary.overshootRate}% des gestes dépassent la cible avant de revenir ou de cliquer.`, 'warning');
    if (summary.firstMoveAccuracy < 70) this.addInsight('La première impulsion part souvent hors de l’axe direct vers la cible.', 'warning');
    if (summary.rhythmConsistency !== null && summary.rhythmConsistency < 65) this.addInsight('Le rythme entre les tirs varie fortement ; la cadence manque encore de régularité.');
    if (summary.confidence === 'low') this.addInsight('Conclusion provisoire : confirme cette tendance avec davantage de tirs comparables.');
  }
}
