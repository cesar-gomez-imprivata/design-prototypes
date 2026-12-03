document.addEventListener('DOMContentLoaded', () => {
  const dropdown = document.getElementById('client-id-select');
  const trigger = document.getElementById('client-id-trigger');
  const panel = dropdown.querySelector('.dropdown__panel');
  const value = dropdown.querySelector('.dropdown__value');
  const items = dropdown.querySelectorAll('.dropdown__item');

  const closePanel = () => {
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
  };

  const openPanel = () => {
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
  };

  trigger.addEventListener('click', () => {
    if (panel.hidden) {
      openPanel();
    } else {
      closePanel();
    }
  });

  items.forEach((item) => {
    item.addEventListener('click', () => {
      items.forEach((other) => {
        other.classList.remove('is-selected');
        other.setAttribute('aria-selected', 'false');
      });
      item.classList.add('is-selected');
      item.setAttribute('aria-selected', 'true');
      value.textContent = item.dataset.value;
      closePanel();
    });
  });

  document.addEventListener('click', (event) => {
    if (!dropdown.contains(event.target)) {
      closePanel();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closePanel();
    }
  });

  const nextBtn = document.getElementById('next-btn');
  const backBtn = document.getElementById('back-btn');
  const overlay = document.getElementById('testing-overlay');

  nextBtn.addEventListener('click', () => {
    trigger.disabled = true;
    backBtn.classList.add('is-disabled');
    nextBtn.disabled = true;
    overlay.hidden = false;
    window.setTimeout(() => {
      window.location.href = 'data-import-job-setup.html';
    }, 1500);
  });
});
