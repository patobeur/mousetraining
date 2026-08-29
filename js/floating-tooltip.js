let activeTooltip = null;
let tooltipSequence = 0;

function positionTooltip(target, tooltip) {
  const gap = 8;
  const margin = 8;
  const targetRect = target.getBoundingClientRect();
  const tooltipRect = tooltip.getBoundingClientRect();
  const centeredLeft = targetRect.left + (targetRect.width - tooltipRect.width) / 2;
  const left = Math.max(margin, Math.min(centeredLeft, window.innerWidth - tooltipRect.width - margin));
  const fitsBelow = targetRect.bottom + gap + tooltipRect.height <= window.innerHeight - margin;
  const top = fitsBelow
    ? targetRect.bottom + gap
    : Math.max(margin, targetRect.top - tooltipRect.height - gap);

  tooltip.style.left = `${Math.round(left)}px`;
  tooltip.style.top = `${Math.round(top)}px`;
  tooltip.dataset.placement = fitsBelow ? 'bottom' : 'top';
  tooltip.style.visibility = 'visible';
}

/** Creates one floating tooltip in document.body and returns the element. */
export function addFloatingTooltip(target, label) {
  removeFloatingTooltip();
  if (!target || !label) return null;

  const tooltip = document.createElement('div');
  const id = `floating-tooltip-${++tooltipSequence}`;
  const previousDescription = target.getAttribute('aria-describedby');
  tooltip.id = id;
  tooltip.className = 'floating-tooltip';
  tooltip.setAttribute('role', 'tooltip');
  tooltip.textContent = label;
  tooltip.style.visibility = 'hidden';

  document.body.appendChild(tooltip);
  target.setAttribute('aria-describedby', previousDescription ? `${previousDescription} ${id}` : id);
  activeTooltip = { tooltip, target, previousDescription };
  positionTooltip(target, tooltip);
  return tooltip;
}

/** Removes the active tooltip from the DOM and restores accessibility state. */
export function removeFloatingTooltip() {
  if (!activeTooltip) return;
  const { tooltip, target, previousDescription } = activeTooltip;

  if (previousDescription) target.setAttribute('aria-describedby', previousDescription);
  else target.removeAttribute('aria-describedby');
  tooltip.remove();
  activeTooltip = null;
}

export function bindFloatingTooltips(elements, { mediaQuery = '(max-width: 800px)' } = {}) {
  const media = window.matchMedia(mediaQuery);
  const bindings = [];

  elements.forEach((element) => {
    const show = () => {
      if (media.matches) addFloatingTooltip(element, element.getAttribute('aria-label'));
    };
    const hide = () => removeFloatingTooltip();
    const onKeydown = (event) => {
      if (event.key === 'Escape') hide();
    };

    element.addEventListener('pointerenter', show);
    element.addEventListener('pointerleave', hide);
    element.addEventListener('focus', show);
    element.addEventListener('blur', hide);
    element.addEventListener('click', hide);
    element.addEventListener('keydown', onKeydown);
    bindings.push({ element, show, hide, onKeydown });
  });

  const hideOnViewportChange = () => removeFloatingTooltip();
  window.addEventListener('resize', hideOnViewportChange);
  window.addEventListener('scroll', hideOnViewportChange, true);

  return () => {
    bindings.forEach(({ element, show, hide, onKeydown }) => {
      element.removeEventListener('pointerenter', show);
      element.removeEventListener('pointerleave', hide);
      element.removeEventListener('focus', show);
      element.removeEventListener('blur', hide);
      element.removeEventListener('click', hide);
      element.removeEventListener('keydown', onKeydown);
    });
    window.removeEventListener('resize', hideOnViewportChange);
    window.removeEventListener('scroll', hideOnViewportChange, true);
    removeFloatingTooltip();
  };
}
