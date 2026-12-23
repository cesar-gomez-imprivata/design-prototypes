// Prototype only, not part of the product: a "Simulate result" control so a reviewer can
// reach the failure states by clicking. It sets the page's `?result=` value and reloads,
// so every check on the page (on load and on Next) returns that outcome until changed.
// Options come from the script tag: data-options="value:Label|value:Label". An empty
// value means the default behavior, with no forced result.
(() => {
  const script = document.currentScript;
  const options = script.dataset.options.split('|').map((pair) => {
    const [value, label] = pair.split(':');
    return { value, label };
  });

  document.addEventListener('DOMContentLoaded', () => {
    const params = new URLSearchParams(location.search);
    const current = params.get('result') || '';

    const panel = document.createElement('div');
    panel.className = 'prototype-simulate';
    panel.innerHTML = `
      <label class="prototype-simulate__label" for="prototype-simulate-select">
        Prototype only · Simulate result
      </label>
      <select class="prototype-simulate__select" id="prototype-simulate-select"></select>`;

    const select = panel.querySelector('select');
    options.forEach(({ value, label }) => {
      const option = new Option(label, value, false, value === current);
      select.append(option);
    });

    select.addEventListener('change', () => {
      if (select.value) params.set('result', select.value);
      else params.delete('result');
      const query = params.toString();
      location.href = location.pathname + (query ? `?${query}` : '');
    });

    document.body.append(panel);
  });
})();
