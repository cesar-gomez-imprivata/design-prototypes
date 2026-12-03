(() => {
  const list = document.getElementById('identifier-list');
  const nextBtn = document.getElementById('next-btn');
  const backBtn = document.getElementById('back-btn');
  const addBtn = document.getElementById('add-btn');
  const addBtnIcon = document.getElementById('add-btn-icon');
  const cancelBtn = document.getElementById('cancel-btn');
  const pageLoader = document.getElementById('page-loader');
  const mainEl = document.querySelector('main');
  const NEXT_HREF = 'select-implementation.html';

  const MAX_IDENTIFIERS = 10;
  const STORAGE_KEY = 'local-identifier-added:list';
  const STORAGE_VERSION = 1;
  let uid = 0;

  const persist = () => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, html: list.innerHTML }));
  };

  const restoreOrReset = () => {
    const [navEntry] = performance.getEntriesByType('navigation');
    const isReload = navEntry ? navEntry.type === 'reload' : false;

    if (isReload) {
      sessionStorage.removeItem(STORAGE_KEY);
      return;
    }

    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (!saved) return;

    try {
      const parsed = JSON.parse(saved);
      if (parsed.version === STORAGE_VERSION && typeof parsed.html === 'string') {
        list.innerHTML = parsed.html;
      } else {
        sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  };

  const getInputs = () => Array.from(list.querySelectorAll('input'));

  const PLACEHOLDERS = {
    name: 'Unique name',
    oid: 'urn:oid:1.1.111',
  };

  const setFieldError = (input, hasError) => {
    input.closest('.field').classList.toggle('has-error', hasError);
  };

  const getSavedIdentifiers = (excludePair) =>
    Array.from(list.querySelectorAll('.identifier-pair')).flatMap((pair) => {
      if (pair === excludePair) return [];
      if (pair.querySelector('input') !== null) return [];
      return [{
        name: pair.querySelector('.summary-row__label').textContent.trim().toLowerCase(),
        oid: pair.querySelector('.summary-row__value').textContent.trim().toLowerCase(),
      }];
    });

  const validateDuplicates = () => {
    const inputs = getInputs();
    if (inputs.length === 0) return false;

    const [mrnInput, oidInput] = inputs;
    const pair = mrnInput.closest('.identifier-pair');
    const saved = getSavedIdentifiers(pair);

    const nameVal = mrnInput.value.trim().toLowerCase();
    const oidVal = oidInput.value.trim();
    const oidValLower = oidVal.toLowerCase();

    const nameDupe = nameVal !== '' && saved.some((s) => s.name === nameVal);
    const oidDupe = oidVal !== '' && saved.some((s) => s.oid === oidValLower);
    const oidInvalid = oidVal !== '' && !/^urn:oid:\d/.test(oidVal);

    const mrnField = mrnInput.closest('.field');
    const oidField = oidInput.closest('.field');

    mrnField.querySelector('.field__error').textContent = nameDupe
      ? 'This name is already in use'
      : 'This field is mandatory';
    oidField.querySelector('.field__error').textContent = oidDupe
      ? 'This OID is already in use'
      : oidInvalid
        ? 'Patient identifier must start with "urn:oid:"'
        : 'This field is mandatory';

    setFieldError(mrnInput, (mrnInput.value.trim() === '' && document.activeElement !== mrnInput) || nameDupe);
    setFieldError(oidInput, (oidVal === '' && document.activeElement !== oidInput) || oidDupe || oidInvalid);

    return nameDupe || oidDupe || oidInvalid;
  };

  const updateSaveState = () => {
    const inputs = getInputs();
    const isEditing = inputs.length > 0;

    if (isEditing) {
      const hasEmpty = inputs.some((input) => input.value.trim() === '');
      const hasDupe = validateDuplicates();
      const pair = inputs[0]?.closest('.identifier-pair');
      const isUnchanged = Boolean(
        pair &&
        inputs[0].value.trim() === pair.dataset.originalMrn &&
        inputs[1].value.trim() === pair.dataset.originalOid
      );
      nextBtn.textContent = 'Save identifier';
      nextBtn.disabled = hasEmpty || hasDupe || isUnchanged;
    } else {
      nextBtn.textContent = 'Next';
      nextBtn.disabled = false;
    }
  };

  const hasResolvableSavedIdentifier = () =>
    Array.from(list.querySelectorAll('.identifier-pair')).some((pair) => {
      const isEditing = pair.querySelector('input') !== null;
      return !isEditing || pair.dataset.new !== 'true';
    });

  const nextDefaultMrn = () => {
    const count = list.querySelectorAll('.identifier-pair').length;
    return `Identifier-${count + 1}`;
  };

  const setIconSrc = (img, disabled) => {
    img.src = `../assets/icon-${img.dataset.icon}-${disabled ? 'grey' : 'blue'}.svg`;
  };

  const updateAddButtonState = () => {
    const count = list.querySelectorAll('.identifier-pair').length;
    const hasEditablePair = list.querySelector('.identifier-pair input') !== null;
    addBtn.disabled = hasEditablePair || count >= MAX_IDENTIFIERS;
    setIconSrc(addBtnIcon, addBtn.disabled);
    addBtn.hidden = hasEditablePair;
    cancelBtn.hidden = !hasEditablePair;
  };

  const updateSummaryActionsState = () => {
    const hasEditablePair = list.querySelector('.identifier-pair input') !== null;

    list.querySelectorAll('[data-action="edit"]').forEach((btn) => {
      btn.disabled = hasEditablePair;
      setIconSrc(btn.querySelector('img'), btn.disabled);
    });

    list.querySelectorAll('[data-action="delete"]').forEach((btn) => {
      btn.disabled = hasEditablePair;
      setIconSrc(btn.querySelector('img'), btn.disabled);
    });
  };

  const createField = (labelText, inputId, value, placeholderText) => {
    const field = document.createElement('div');
    field.className = 'field field--full field--reserved';

    const label = document.createElement('label');
    label.setAttribute('for', inputId);
    label.textContent = labelText;

    const input = document.createElement('input');
    input.type = 'text';
    input.id = inputId;
    input.value = value;
    if (placeholderText) input.placeholder = placeholderText;

    const error = document.createElement('span');
    error.className = 'field__error';
    error.textContent = 'This field is mandatory';

    field.append(label, input, error);
    return field;
  };

  const buildEditingFields = (mrnValue, oidValue) => {
    uid += 1;
    return [
      createField('Name', `local-mrn-${uid}`, mrnValue, PLACEHOLDERS.name),
      createField('Patient Identifier OID', `local-oid-${uid}`, oidValue, PLACEHOLDERS.oid),
    ];
  };

  const appendNewPair = (mrnValue, oidValue) => {
    const pair = document.createElement('div');
    pair.className = 'identifier-pair';
    pair.dataset.new = 'true';
    pair.append(...buildEditingFields(mrnValue, oidValue));
    list.append(pair);
    return pair;
  };

  const ensureAtLeastOnePair = () => {
    if (list.querySelectorAll('.identifier-pair').length > 0) return;
    appendNewPair('Identifier-1', 'urn:oid:1.2.36.146.595.217.0.9');
  };

  const createSummary = (mrnValue, oidValue) => {
    const summary = document.createElement('div');
    summary.className = 'summary-row summary-row--identifier';

    const details = document.createElement('div');
    details.className = 'summary-row__details';

    const titleRow = document.createElement('div');
    titleRow.className = 'summary-row__title-row';

    const label = document.createElement('p');
    label.className = 'summary-row__label';
    label.textContent = mrnValue;

    titleRow.append(label);

    const value = document.createElement('p');
    value.className = 'summary-row__value';
    value.textContent = oidValue;

    details.append(titleRow, value);

    const actions = document.createElement('div');
    actions.className = 'summary-row__icon-actions';
    actions.innerHTML = `
      <button type="button" class="icon-btn" data-action="delete" data-tooltip="Delete" aria-label="Delete local identifier">
        <img class="icon-btn__glyph icon-btn__glyph--trash" data-icon="trash" src="../assets/icon-trash-blue.svg" alt="" aria-hidden="true">
      </button>
      <button type="button" class="icon-btn" data-action="edit" data-tooltip="Edit" aria-label="Edit local identifier">
        <img class="icon-btn__glyph" data-icon="edit" src="../assets/icon-edit-blue.svg" alt="" aria-hidden="true">
      </button>
    `;

    summary.append(details, actions);
    return summary;
  };

  const discardEditablePairs = () => {
    list.querySelectorAll('.identifier-pair').forEach((pair) => {
      if (pair.querySelector('input') === null) return;
      if (pair.dataset.new === 'true') {
        pair.remove();
      } else {
        pair.replaceChildren(createSummary(pair.dataset.originalMrn, pair.dataset.originalOid));
      }
    });
  };

  const refresh = () => {
    updateSaveState();
    updateAddButtonState();
    updateSummaryActionsState();
    persist();
  };

  const discardEdits = () => {
    discardEditablePairs();
    refresh();
  };

  backBtn.addEventListener('click', discardEdits);
  nextBtn.addEventListener('click', () => {
    if (nextBtn.disabled) return;
    const inputs = getInputs();
    if (inputs.length > 0) {
      // Edit mode — save the identifier
      list.querySelectorAll('.identifier-pair').forEach((pair) => {
        const pairInputs = pair.querySelectorAll('input');
        if (pairInputs.length === 0) return;
        const [mrnInput, oidInput] = pairInputs;
        delete pair.dataset.new;
        pair.replaceChildren(createSummary(mrnInput.value.trim(), oidInput.value.trim()));
      });
      refresh();
    } else {
      // Static mode — show loader then navigate
      if (mainEl) mainEl.hidden = true;
      if (pageLoader) pageLoader.hidden = false;
      window.setTimeout(() => { window.location.href = NEXT_HREF; }, 1500);
    }
  });
  cancelBtn.addEventListener('click', () => {
    discardEdits();
  });

  list.addEventListener('input', (event) => {
    if (event.target.tagName !== 'INPUT') return;
    updateSaveState();
    persist();
  });

  list.addEventListener('blur', (event) => {
    if (event.target.tagName !== 'INPUT') return;
    updateSaveState();
  }, true);

  addBtn.addEventListener('click', () => {
    if (addBtn.disabled) return;

    const count = list.querySelectorAll('.identifier-pair').length;
    const pair = appendNewPair(nextDefaultMrn(), `urn:oid:1.2.36.146.595.217.0.${9 - count}`);

    const mrnInput = pair.querySelector('input');
    list.scrollTop = list.scrollHeight;
    mrnInput.focus();

    refresh();
  });

  list.addEventListener('click', (event) => {
    const deleteBtn = event.target.closest('[data-action="delete"]');
    if (deleteBtn) {
      if (deleteBtn.disabled) return;
      deleteBtn.closest('.identifier-pair').remove();
      refresh();
      return;
    }

    const editBtn = event.target.closest('[data-action="edit"]');
    if (editBtn) {
      if (editBtn.disabled) return;
      const pair = editBtn.closest('.identifier-pair');
      const mrnValue = pair.querySelector('.summary-row__label').textContent;
      const oidValue = pair.querySelector('.summary-row__value').textContent;

      pair.dataset.originalMrn = mrnValue;
      pair.dataset.originalOid = oidValue;
      pair.replaceChildren(...buildEditingFields(mrnValue, oidValue));

      refresh();
    }
  });

  restoreOrReset();

  updateSaveState();
  updateAddButtonState();
  updateSummaryActionsState();
})();
