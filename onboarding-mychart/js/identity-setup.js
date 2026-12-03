(() => {
  const { wizardState } = window;
  const fields = [{ input: document.getElementById('mychartUrl'), base: wizardState.mychartBase }];
  const nextBtn = document.getElementById('next-btn');
  const nextHref = nextBtn.getAttribute('href');

  const isValid = ({ input, base }) => Boolean(base(input.value));

  const updateNextState = () => {
    const blocked = fields.some((field) => !isValid(field));
    nextBtn.classList.toggle('is-disabled', blocked);
    if (blocked) {
      nextBtn.setAttribute('aria-disabled', 'true');
      nextBtn.setAttribute('href', '#');
    } else {
      nextBtn.removeAttribute('aria-disabled');
      nextBtn.setAttribute('href', nextHref);
    }
  };

  fields.forEach((field) => {
    wizardState.bind(field.input, field.input.id);
    field.input.addEventListener('input', () => {
      field.input.closest('.field').classList.toggle('has-error', !isValid(field));
      updateNextState();
    });
    // Show the cleaned-up base once the user leaves the field.
    field.input.addEventListener('blur', () => {
      const base = field.base(field.input.value);
      if (base && base !== field.input.value) {
        field.input.value = base;
        wizardState.set(field.input.id, base);
      }
      field.input.closest('.field').classList.toggle('has-error', !isValid(field));
    });
  });

  updateNextState();
})();
