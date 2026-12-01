(() => {
  const cards = Array.from(document.querySelectorAll('.ehr-card'));
  const nextBtn = document.getElementById('next-btn');
  const nextHrefByEhr = {
    epic: 'account-configuration-url.html',
    generic: 'account-configuration-url.html',
  };

  cards.forEach((card) => {
    card.addEventListener('click', () => {
      cards.forEach((other) => {
        other.classList.toggle('is-selected', other === card);
        other.setAttribute('aria-checked', String(other === card));
      });
      nextBtn.classList.remove('is-disabled');
      nextBtn.removeAttribute('aria-disabled');
      nextBtn.href = nextHrefByEhr[card.dataset.ehr] || '#';
      window.localStorage.setItem('selected-ehr', card.dataset.ehr);
    });
  });

})();
