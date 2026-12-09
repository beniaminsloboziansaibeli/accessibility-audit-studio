/**
 * BFSG Studio accessibility fixes: behaviour that templates alone cannot fix.
 * One block per issue ID (see ../../../../ISSUES.md). Loaded from layout/base override.
 */
(function () {
  'use strict';

  // SW-07 · WCAG 3.2.2 / 2.4.3 · Changing the sort order re-renders the listing, including the
  // sort select itself, and the keyboard focus fell back to the top of the page. Focus is put
  // back on the new sort select.
  document.addEventListener('change', function (event) {
    var select = event.target;
    if (!(select instanceof HTMLSelectElement) || !select.classList.contains('sorting')) return;
    var observer = new MutationObserver(function () {
      if (document.contains(select)) return;
      var replacement = document.querySelector('select.sorting');
      if (replacement) {
        replacement.focus();
        observer.disconnect();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    setTimeout(function () {
      observer.disconnect();
    }, 10000);
  });

  // SW-08 · WCAG 1.4.13 · Main navigation dropdowns open on hover and cover the page; Escape
  // now closes them without moving the pointer.
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    document
      .querySelectorAll('.main-navigation-menu-list .dropdown-menu.show')
      .forEach(function (menu) {
        var toggle =
          menu.parentElement && menu.parentElement.querySelector('[data-bs-toggle="dropdown"]');
        var instance = toggle && window.bootstrap && window.bootstrap.Dropdown.getInstance(toggle);
        if (instance) instance.hide();
        menu.classList.remove('show');
        if (toggle) toggle.setAttribute('aria-expanded', 'false');
      });
  });
})();
