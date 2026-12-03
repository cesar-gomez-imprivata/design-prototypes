document.addEventListener('DOMContentLoaded', () => {
  const clientIdInput = document.getElementById('client-id');
  const field = clientIdInput.closest('.field');
  const nextBtn = document.getElementById('next-btn');
  const overlay = document.getElementById('testing-overlay');

  clientIdInput.addEventListener('input', () => {
    if (clientIdInput.value.trim() !== '') {
      field.classList.remove('has-error');
    }
  });

  clientIdInput.addEventListener('blur', () => {
    if (clientIdInput.value.trim() === '') {
      field.classList.add('has-error');
    }
  });

  nextBtn.addEventListener('click', () => {
    if (clientIdInput.value.trim() === '') {
      field.classList.add('has-error');
      clientIdInput.focus();
      return;
    }

    overlay.hidden = false;
    nextBtn.classList.add('is-disabled');
    nextBtn.setAttribute('aria-disabled', 'true');

    window.setTimeout(() => {
      window.location.href = 'practitioner-login.html';
    }, 1500);
  });
});
