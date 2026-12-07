(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var tapCardBtn = document.getElementById("tap-card-btn");
    var toastDismiss = document.getElementById("itg-toast-dismiss");
    var toast = document.getElementById("itg-toast");

    if (tapCardBtn) {
      tapCardBtn.addEventListener("click", function () {
        if (tapCardBtn.dataset.tapping) return;
        tapCardBtn.dataset.tapping = "1";
        tapCardBtn.classList.add("tapping");
        var label = tapCardBtn.querySelector(".itg-hex-label");
        if (label) label.textContent = "reading…";
        setTimeout(function () {
          window.location.href = "pages/schedule.html?from=login";
        }, 1200);
      });
    }

    if (toastDismiss && toast) {
      toastDismiss.addEventListener("click", function () {
        toast.classList.add("hidden");
      });
    }

    var tapUserBtn = document.getElementById("tap-user-btn");
    var loginPanel = document.getElementById("itg-login-panel");
    var loginForm = document.getElementById("itg-login-form");
    var usernameInput = document.getElementById("itg-login-username");
    var passwordInput = document.getElementById("itg-login-password");
    var submitBtn = document.getElementById("itg-login-submit");

    function updateSubmitState() {
      if (!submitBtn) return;
      var hasUsername = usernameInput && usernameInput.value.length > 0;
      var hasPassword = passwordInput && passwordInput.value.length > 0;
      submitBtn.disabled = !(hasUsername && hasPassword);
    }

    if (submitBtn) submitBtn.disabled = true;
    if (usernameInput) usernameInput.addEventListener("input", updateSubmitState);
    if (passwordInput) passwordInput.addEventListener("input", updateSubmitState);

    function openLoginPanel() {
      if (!loginPanel) return;
      if (tapUserBtn) tapUserBtn.classList.add("is-hidden");
      loginPanel.hidden = false;
      void loginPanel.offsetWidth;
      loginPanel.classList.add("is-open");
      if (usernameInput) {
        setTimeout(function () { usernameInput.focus(); }, 60);
      }
    }

    function closeLoginPanel() {
      if (!loginPanel) return;
      loginPanel.classList.remove("is-open");
      if (tapUserBtn) tapUserBtn.classList.remove("is-hidden");
      var onEnd = function (e) {
        if (e.propertyName !== "opacity") return;
        loginPanel.hidden = true;
        loginPanel.removeEventListener("transitionend", onEnd);
      };
      loginPanel.addEventListener("transitionend", onEnd);
    }

    if (tapUserBtn && loginPanel) {
      tapUserBtn.addEventListener("click", function () {
        openLoginPanel();
      });
    }

    if (loginPanel) {
      loginPanel.addEventListener("focusout", function (e) {
        // If focus is moving to another element inside the panel, keep it open
        var next = e.relatedTarget;
        if (next && loginPanel.contains(next)) return;
        closeLoginPanel();
      });
    }

    if (loginForm) {
      loginForm.addEventListener("submit", function (e) {
        e.preventDefault();
        window.location.href = "pages/schedule.html?from=login";
      });
    }

    var cancelBtn = document.getElementById("itg-login-cancel");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", function () {
        if (document.activeElement && loginPanel && loginPanel.contains(document.activeElement)) {
          document.activeElement.blur();
        }
        closeLoginPanel();
      });
    }
  });
})();
