const SVG_NS = 'http://www.w3.org/2000/svg';

export const MODE_LABELS = Object.freeze({
  gridshot: 'Gridshot',
  tracking: 'Tracking',
  reflex: 'Reflex Pop',
  microshot: 'Micro-Shot',
  custom: 'Personnalisé'
});

const MODE_ICON_SHAPES = Object.freeze({
  gridshot: [
    ['circle', { cx: 7, cy: 7, r: 2.5 }],
    ['circle', { cx: 17, cy: 7, r: 2.5 }],
    ['circle', { cx: 12, cy: 17, r: 2.5 }]
  ],
  tracking: [
    ['path', { d: 'M4 15c3-8 7-8 10-3s5 3 6-2' }],
    ['polyline', { points: '16 7 20 10 17 13' }]
  ],
  reflex: [
    ['polyline', { points: '13 2 5 14 11 14 10 22 19 9 13 9 13 2' }]
  ],
  microshot: [
    ['circle', { cx: 12, cy: 12, r: 2.5 }],
    ['path', { d: 'M12 3v4M12 17v4M3 12h4M17 12h4' }]
  ],
  custom: [
    ['path', { d: 'M4 6h5M15 6h5M4 12h9M17 12h3M4 18h2M10 18h10' }],
    ['circle', { cx: 12, cy: 6, r: 2 }],
    ['circle', { cx: 15, cy: 12, r: 2 }],
    ['circle', { cx: 8, cy: 18, r: 2 }]
  ]
});

export function getModeLabel(mode) {
  return MODE_LABELS[mode] || mode || 'Mode inconnu';
}

export function createModeIcon(mode, className = 'mode-icon') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add(...className.split(' ').filter(Boolean));

  const shapes = MODE_ICON_SHAPES[mode] || MODE_ICON_SHAPES.custom;
  for (const [tagName, attributes] of shapes) {
    const shape = document.createElementNS(SVG_NS, tagName);
    Object.entries(attributes).forEach(([name, value]) => shape.setAttribute(name, String(value)));
    svg.appendChild(shape);
  }

  return svg;
}
