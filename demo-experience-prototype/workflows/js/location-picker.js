(function () {
  const $ = (id) => document.getElementById(id);
  const locationModal = $('location-modal');
  const siteLink = $('site-link');
  if (!locationModal || !siteLink) return;

  const LOCATION_KEY_BASE = 'cosmosemr:selectedLocation';
  const patientId = new URLSearchParams(window.location.search).get('patient');
  const LOCATION_KEY = patientId ? LOCATION_KEY_BASE + ':' + patientId : LOCATION_KEY_BASE;
  (function applySavedLocation() {
    try {
      const saved = localStorage.getItem(LOCATION_KEY);
      if (!saved) return;
      const label = siteLink.querySelector('.site-link-label');
      if (label) label.textContent = saved;
    } catch (_) {}
  })();

  const locationSelect = $('location-select');
  const locationSelectInput = $('location-select-input');
  const locationSelectGhostTyped = document.querySelector('#location-select-ghost .field-select-ghost-typed');
  const locationSelectGhostSuffix = document.querySelector('#location-select-ghost .field-select-ghost-suffix');
  const locationDropdown = $('location-dropdown');

  function on(el, event, handler) {
    if (el) el.addEventListener(event, handler);
  }

  function setBackgroundInert(inert) {
    if (!locationModal || !locationModal.parentElement) return;
    Array.prototype.forEach.call(locationModal.parentElement.children, function (child) {
      if (child === locationModal) return;
      if (inert) child.setAttribute('inert', '');
      else child.removeAttribute('inert');
    });
  }
  function openLocationModal() {
    if (!locationModal) return;
    locationModal.hidden = false;
    setBackgroundInert(true);
    const label = siteLink && siteLink.querySelector('.site-link-label');
    const currentValue = label ? label.textContent.trim() : '';
    if (currentValue) {
      dropdownItems.forEach(function (it) {
        it.setAttribute('aria-selected', it.getAttribute('data-value') === currentValue ? 'true' : 'false');
      });
      if (locationSelectInput) {
        locationSelectInput.value = currentValue;
        updateGhost('');
      }
    }
    if (locationSelectInput) {
      suppressNextFocusOpen = true;
      locationSelectInput.focus();
    }
  }
  function closeLocationModal() {
    if (!locationModal) return;
    closeDropdown();
    if (locationSelectInput) locationSelectInput.value = '';
    updateGhost('');
    locationModal.hidden = true;
    setBackgroundInert(false);
    if (siteLink) siteLink.focus();
  }
  const dropdownItems = locationDropdown
    ? Array.prototype.slice.call(locationDropdown.querySelectorAll('.field-dropdown-item'))
    : [];

  function openDropdown(focusItem) {
    if (!locationDropdown || !locationSelect) return;
    locationDropdown.hidden = false;
    locationSelect.setAttribute('aria-expanded', 'true');
    if (focusItem) {
      const selected = dropdownItems.find(function (it) { return it.getAttribute('aria-selected') === 'true'; });
      const target = selected || dropdownItems[0];
      if (target) target.focus();
    }
  }
  function closeDropdown() {
    if (!locationDropdown || !locationSelect) return;
    locationDropdown.hidden = true;
    locationSelect.setAttribute('aria-expanded', 'false');
  }
  let suppressNextFocusOpen = false;
  function selectItem(item) {
    if (!item) return;
    const value = item.getAttribute('data-value');
    if (value && locationSelectInput) {
      locationSelectInput.value = value;
      updateGhost(value);
    }
    dropdownItems.forEach(function (it) { it.setAttribute('aria-selected', it === item ? 'true' : 'false'); });
    closeDropdown();
    if (locationSelectInput && document.activeElement !== locationSelectInput) {
      suppressNextFocusOpen = true;
      locationSelectInput.focus();
    }
  }
  function focusItemByOffset(current, offset) {
    if (!dropdownItems.length) return;
    let index = dropdownItems.indexOf(current);
    if (index === -1) index = 0;
    else index = (index + offset + dropdownItems.length) % dropdownItems.length;
    dropdownItems[index].focus();
  }
  function updateGhost(typed) {
    if (!locationSelectGhostTyped || !locationSelectGhostSuffix) return;
    if (!typed) {
      locationSelectGhostTyped.textContent = '';
      locationSelectGhostSuffix.textContent = '';
      return;
    }
    const match = findPrefixMatch(typed);
    if (match) {
      locationSelectGhostTyped.textContent = typed;
      locationSelectGhostSuffix.textContent = match.value.slice(typed.length);
    } else {
      locationSelectGhostTyped.textContent = '';
      locationSelectGhostSuffix.textContent = '';
    }
  }
  function findPrefixMatch(typed) {
    if (!typed) return null;
    const q = typed.toLowerCase();
    for (let i = 0; i < dropdownItems.length; i++) {
      const value = dropdownItems[i].getAttribute('data-value') || '';
      if (value.toLowerCase().startsWith(q)) return { item: dropdownItems[i], value: value };
    }
    return null;
  }
  function scrollItemIntoView(item) {
    if (!item || !locationDropdown) return;
    const itemTop = item.offsetTop;
    const itemBottom = itemTop + item.offsetHeight;
    const viewTop = locationDropdown.scrollTop;
    const viewBottom = viewTop + locationDropdown.clientHeight;
    if (itemTop < viewTop || itemBottom > viewBottom) {
      locationDropdown.scrollTop = itemTop;
    }
  }

  on(siteLink, 'click', openLocationModal);
  on($('location-modal-close'), 'click', closeLocationModal);
  on($('location-modal-select'), 'click', function () {
    if (locationSelectInput && siteLink) {
      const label = siteLink.querySelector('.site-link-label');
      const selected = dropdownItems.find(function (it) { return it.getAttribute('aria-selected') === 'true'; });
      const value = (selected && selected.getAttribute('data-value')) || locationSelectInput.value;
      if (label && value) {
        label.textContent = value;
        try { localStorage.setItem(LOCATION_KEY, value); } catch (_) {}
      }
    }
    closeLocationModal();
  });
  if (locationSelect) {
    locationSelect.addEventListener('mousedown', function (event) {
      if (event.target !== locationSelectInput) {
        event.preventDefault();
        if (locationSelectInput) locationSelectInput.focus();
      }
    });
    locationSelect.addEventListener('click', function () {
      if (locationDropdown && locationDropdown.hidden) openDropdown(false);
    });
  }
  if (locationSelectInput) {
    locationSelectInput.addEventListener('focus', function () {
      if (suppressNextFocusOpen) {
        suppressNextFocusOpen = false;
        return;
      }
      openDropdown(false);
    });
    locationSelectInput.addEventListener('input', function () {
      const typed = locationSelectInput.value;
      openDropdown(false);
      updateGhost(typed);
      const match = findPrefixMatch(typed);
      if (match) scrollItemIntoView(match.item);
    });
    locationSelectInput.addEventListener('keydown', function (event) {
      switch (event.key) {
        case 'ArrowDown':
          event.preventDefault();
          openDropdown(false);
          if (dropdownItems.length) {
            const match = findPrefixMatch(locationSelectInput.value);
            (match ? match.item : dropdownItems[0]).focus();
          }
          break;
        case 'Enter': {
          event.preventDefault();
          const match = findPrefixMatch(locationSelectInput.value);
          if (match) selectItem(match.item);
          break;
        }
        case 'Tab': {
          const match = findPrefixMatch(locationSelectInput.value);
          if (match && locationSelectInput.value && locationSelectInput.value !== match.value) {
            event.preventDefault();
            locationSelectInput.value = match.value;
            updateGhost(match.value);
          }
          break;
        }
      }
    });
  }
  dropdownItems.forEach(function (item) {
    item.addEventListener('click', function () { selectItem(item); });
    item.addEventListener('keydown', function (event) {
      switch (event.key) {
        case 'ArrowDown':
          event.preventDefault();
          focusItemByOffset(item, 1);
          break;
        case 'ArrowUp':
          event.preventDefault();
          focusItemByOffset(item, -1);
          break;
        case 'Home':
          event.preventDefault();
          if (dropdownItems[0]) dropdownItems[0].focus();
          break;
        case 'End':
          event.preventDefault();
          if (dropdownItems.length) dropdownItems[dropdownItems.length - 1].focus();
          break;
        case 'Enter':
        case ' ':
          event.preventDefault();
          selectItem(item);
          break;
      }
    });
  });
  on(locationModal, 'click', function (event) {
    if (locationDropdown && !locationDropdown.hidden) {
      const clickedInsideSelect = locationSelect && locationSelect.contains(event.target);
      const clickedInsideDropdown = locationDropdown.contains(event.target);
      if (!clickedInsideSelect && !clickedInsideDropdown) closeDropdown();
    }
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      if (locationDropdown && !locationDropdown.hidden) closeDropdown();
    }
  });
})();
