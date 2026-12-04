// Copy buttons. Three kinds:
//   [data-copy]       on a settings row: copies the value in its row
//   [data-copy-text]  inline (record names in steps, claim names): copies its own text
//   [data-copy-all]   copies every value on the page, grouped by Epic screen, so a whole
//                     page can be pasted into a ticket or sent to whoever does the build
document.addEventListener('DOMContentLoaded', () => {
  const flash = (btn, icon) => {
    btn.dataset.tooltip = 'Copied';
    if (icon) icon.src = '../assets/icon-copy-grey.svg';
    btn.disabled = true;
    window.appTooltip?.lock();
    window.appTooltip?.refresh(btn);
    window.setTimeout(() => {
      btn.dataset.tooltip = 'Copy';
      if (icon) icon.src = '../assets/icon-copy-blue.svg';
      btn.disabled = false;
      window.appTooltip?.unlock(btn);
    }, 2000);
  };

  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const value = btn.closest('.settings-row').querySelector('.settings-row__value');
      navigator.clipboard.writeText(value.textContent.trim());
      flash(btn, btn.querySelector('img'));
    });
  });

  document.querySelectorAll('[data-copy-text]').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigator.clipboard.writeText(btn.dataset.copyText);
      flash(btn, btn.querySelector('img'));
    });
  });

  // "Screen name" then "Label: value" lines, in page order; claim rows as tab-separated columns.
  const pageText = () => {
    const title = document.querySelector('.wizard-card__header h1').textContent.trim();
    const blocks = [title];
    document.querySelectorAll('.wizard-card__body .info-panel').forEach((panel) => {
      const heading = panel.querySelector('.info-panel__title')?.textContent.trim();
      const lines = [];
      panel.querySelectorAll('.settings-row').forEach((row) => {
        const label = row.querySelector('.settings-row__label')?.textContent.replace('Type ahead', '').trim();
        const value = row.querySelector('.settings-row__value')?.textContent.trim();
        if (label && value) lines.push(`${label}: ${value}`);
      });
      panel.querySelectorAll('.claims-table__row:not(.claims-table__row--head)').forEach((row) => {
        lines.push(Array.from(row.children).map((cell) => cell.textContent.trim()).filter(Boolean).join('\t'));
      });
      if (heading && lines.length) blocks.push(`${heading}\n${lines.join('\n')}`);
    });
    return blocks.join('\n\n');
  };

  document.querySelectorAll('[data-copy-all]').forEach((btn) => {
    const label = btn.querySelector('span');
    const icon = btn.querySelector('img');
    btn.addEventListener('click', () => {
      navigator.clipboard.writeText(pageText());
      label.textContent = 'Copied';
      if (icon) icon.src = '../assets/icon-copy-grey.svg';
      btn.disabled = true;
      window.setTimeout(() => {
        label.textContent = 'Copy all values';
        if (icon) icon.src = '../assets/icon-copy-blue.svg';
        btn.disabled = false;
      }, 2000);
    });
  });
});
