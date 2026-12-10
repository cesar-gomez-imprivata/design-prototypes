document.addEventListener('DOMContentLoaded', function () {
  var STORAGE_KEY = 'sidebarCollapsed';
  var sidebar = document.querySelector('.chart-sidebar');
  var btn = document.getElementById('sidebar-toggle-btn');
  var icon = document.getElementById('sidebar-toggle-icon');
  var tooltip = document.getElementById('sidebar-toggle-tooltip');

  if (!sidebar || !btn || !icon) return;

  function applyState(collapsed) {
    if (collapsed) {
      sidebar.classList.add('is-collapsed');
      icon.src = '../assets/icons/icon-sidebar-toggle-left.svg';
      btn.setAttribute('aria-label', 'Expand sidebar');
      if (tooltip) tooltip.textContent = 'Uncollapse';
    } else {
      sidebar.classList.remove('is-collapsed');
      icon.src = '../assets/icons/icon-sidebar-toggle-right.svg';
      btn.setAttribute('aria-label', 'Collapse sidebar');
      if (tooltip) tooltip.textContent = 'Collapse';
    }
  }

  function expandWithTransition(onExpanded) {
    localStorage.setItem(STORAGE_KEY, 'false');
    sidebar.classList.add('is-animating');

    sidebar.addEventListener('transitionend', function handler(e) {
      if (e.propertyName !== 'width') return;
      sidebar.classList.remove('is-animating');
      sidebar.removeEventListener('transitionend', handler);

      // Fade in the now-visible panel
      var panels = sidebar.querySelectorAll('.chart-sidebar-contents:not([hidden])');
      panels.forEach(function (panel) {
        panel.classList.add('is-fading-in');
        panel.getBoundingClientRect();
        panel.classList.add('is-visible');
        panel.addEventListener('transitionend', function cleanup() {
          panel.classList.remove('is-fading-in', 'is-visible');
          panel.removeEventListener('transitionend', cleanup);
        });
      });

      if (onExpanded) onExpanded();
    });

    applyState(false);
  }

  // Restore persisted state on load — no animation
  // Remove the pre-paint class that prevented flicker; JS takes over from here
  document.documentElement.classList.remove('sidebar-pre-collapsed');
  applyState(localStorage.getItem(STORAGE_KEY) === 'true');

  // Toggle button: collapse or expand, restoring the last active tab
  btn.addEventListener('click', function () {
    var collapsed = !sidebar.classList.contains('is-collapsed');
    if (collapsed) {
      // Collapsing
      localStorage.setItem(STORAGE_KEY, 'true');
      sidebar.classList.add('is-animating');
      sidebar.addEventListener('transitionend', function handler(e) {
        if (e.propertyName !== 'width') return;
        sidebar.classList.remove('is-animating');
        sidebar.removeEventListener('transitionend', handler);
      });
      applyState(true);
    } else {
      // Expanding — last active tab is already active, nothing extra needed
      expandWithTransition(null);
    }
  });

  // Clicking an active (non-disabled) tab while collapsed expands the sidebar
  // and makes the clicked tab active
  var tabs = sidebar.querySelectorAll('.content-tabs--right .content-tab:not(.content-tab-disabled)');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      if (!sidebar.classList.contains('is-collapsed')) return;
      // Tab switching is handled by patient-tab.js; we just need to expand
      expandWithTransition(null);
    });
  });
});
