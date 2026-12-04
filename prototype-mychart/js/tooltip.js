(() => {
  const GAP = 8;

  let tooltip = null;
  let label = null;
  let activeTrigger = null;
  let locked = false;

  const ensureTooltip = () => {
    if (tooltip) return;
    tooltip = document.createElement('div');
    tooltip.className = 'app-tooltip';

    label = document.createElement('span');
    tooltip.appendChild(label);

    const arrow = document.createElement('div');
    arrow.className = 'app-tooltip__arrow';
    tooltip.appendChild(arrow);

    document.body.appendChild(tooltip);
  };

  const position = (trigger) => {
    const triggerRect = trigger.getBoundingClientRect();
    const tooltipRect = tooltip.getBoundingClientRect();
    const left = triggerRect.left + triggerRect.width / 2 - tooltipRect.width / 2;
    const top = triggerRect.top - tooltipRect.height - GAP;
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  };

  const show = (trigger) => {
    ensureTooltip();
    activeTrigger = trigger;
    label.textContent = trigger.dataset.tooltip;
    tooltip.classList.add('is-visible');
    position(trigger);
  };

  const hide = () => {
    if (locked) return;
    activeTrigger = null;
    if (tooltip) tooltip.classList.remove('is-visible');
  };

  window.appTooltip = {
    show,
    hide,
    refresh(trigger) {
      if (trigger === activeTrigger) show(trigger);
    },
    lock() {
      locked = true;
    },
    unlock(trigger) {
      locked = false;
      if (trigger && trigger.matches(':hover')) {
        show(trigger);
      } else {
        hide();
      }
    },
  };

  document.addEventListener('mouseover', (event) => {
    const trigger = event.target.closest('[data-tooltip]');
    if (trigger && !trigger.disabled) show(trigger);
  });

  document.addEventListener('mouseout', (event) => {
    const trigger = event.target.closest('[data-tooltip]');
    if (trigger && trigger === activeTrigger) hide();
  });

  document.addEventListener('focusin', (event) => {
    const trigger = event.target.closest('[data-tooltip]');
    if (trigger && !trigger.disabled) show(trigger);
  });

  document.addEventListener('focusout', (event) => {
    const trigger = event.target.closest('[data-tooltip]');
    if (trigger && trigger === activeTrigger) hide();
  });

  const followOrHide = () => {
    if (locked && activeTrigger) {
      position(activeTrigger);
    } else {
      hide();
    }
  };

  window.addEventListener('scroll', followOrHide, true);
  window.addEventListener('resize', followOrHide);
})();
