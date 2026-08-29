import { buildProgressReport } from './progress.js';
import { createModeIcon } from './mode-icons.js';

const TREND_LABELS = Object.freeze({
  up: 'En hausse',
  down: 'En baisse',
  stable: 'Stable',
  pending: 'À confirmer'
});

export class ProgressView {
  constructor({ grid, insights, summary }) {
    this.grid = grid;
    this.insights = insights;
    this.summary = summary;
  }

  render(history) {
    if (!this.grid || !this.insights || !this.summary) return;
    const report = buildProgressReport(history);
    this.grid.replaceChildren();
    this.insights.replaceChildren();

    if (report.comparableSessions === 0) {
      this.summary.textContent = 'Les nouvelles sessions apparaîtront ici. Trois parties comparables sont nécessaires pour dégager une première tendance.';
      return;
    }

    this.summary.textContent = `${report.comparableSessions} session${report.comparableSessions > 1 ? 's' : ''} comparable${report.comparableSessions > 1 ? 's' : ''}. Les tendances utilisent au maximum les 12 dernières parties de chaque scénario.`;

    const charts = [];
    report.modes.forEach((mode) => {
      const card = document.createElement('article');
      card.className = 'progress-card';

      const heading = document.createElement('div');
      heading.className = 'progress-card-heading';
      const titleGroup = document.createElement('div');
      titleGroup.className = 'progress-card-title';
      const title = document.createElement('h3');
      title.textContent = mode.label;
      titleGroup.append(createModeIcon(mode.key.split(':')[0]), title);
      const trend = document.createElement('span');
      trend.className = `trend-badge trend-${mode.direction}`;
      trend.textContent = TREND_LABELS[mode.direction];
      heading.append(titleGroup, trend);

      const metric = document.createElement('div');
      metric.className = 'progress-metric';
      metric.textContent = `${mode.primaryValue}${mode.primaryUnit}`;

      const caption = document.createElement('p');
      caption.className = 'progress-caption';
      caption.textContent = `${mode.primaryLabel} · ${mode.count} partie${mode.count > 1 ? 's' : ''}`;

      const canvas = document.createElement('canvas');
      canvas.className = 'progress-sparkline';
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', `Évolution de ${mode.primaryLabel.toLowerCase()} pour ${mode.label}`);

      card.append(heading, metric, caption, canvas);
      this.grid.appendChild(card);
      charts.push({ canvas, values: mode.values, direction: mode.direction });
    });

    if (report.insights.length === 0) {
      const item = document.createElement('li');
      item.className = 'insight-pending';
      item.textContent = 'Continue encore quelques parties dans un même mode : les retours commencent à partir de trois sessions comparables.';
      this.insights.appendChild(item);
    } else {
      report.insights.forEach((insight) => {
        const item = document.createElement('li');
        item.className = `insight-${insight.tone}`;
        item.textContent = insight.text;
        this.insights.appendChild(item);
      });
    }

    requestAnimationFrame(() => charts.forEach((chart) => this.renderSparkline(chart)));
  }

  renderSparkline({ canvas, values, direction }) {
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 260;
    const height = canvas.clientHeight || 72;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    const ctx = canvas.getContext('2d');
    const styles = getComputedStyle(document.documentElement);
    const primary = styles.getPropertyValue('--primary').trim() || '#00f0ff';
    const danger = styles.getPropertyValue('--accent-red').trim() || '#ef4444';
    const muted = styles.getPropertyValue('--text-dim').trim() || '#6b7280';
    const color = direction === 'down' ? danger : direction === 'stable' ? muted : primary;
    const padding = 8;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const spread = Math.max(1, max - min);

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();

    values.forEach((value, index) => {
      const x = values.length === 1 ? width / 2 : padding + (index / (values.length - 1)) * (width - padding * 2);
      const y = height - padding - ((value - min) / spread) * (height - padding * 2);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    if (values.length === 1) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
