/**
 * Storefront child theme: small behaviour fixes. One block per issue ID (see ../../ISSUES.md).
 */
(function () {
  'use strict';

  // WOO-09 · WCAG 1.4.13 · The mini cart opens on hover and covers the page; Escape closes it
  // without moving the pointer. It opens again after the pointer or focus leaves and returns.
  document.querySelectorAll('.site-header-cart').forEach(function (cart) {
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && (cart.matches(':hover') || cart.matches(':focus-within'))) {
        cart.classList.add('bfsg-dismissed');
        var link = cart.querySelector('.cart-contents');
        if (link && cart.contains(document.activeElement)) link.focus();
      }
    });
    // A new hover, or focus leaving the cart, ends the dismissal.
    cart.addEventListener('mouseenter', function () {
      cart.classList.remove('bfsg-dismissed');
    });
    cart.addEventListener('focusout', function (event) {
      if (!cart.contains(event.relatedTarget)) cart.classList.remove('bfsg-dismissed');
    });
  });

  // WOO-14 · WCAG 1.4.13 · Previous/next product tabs: Escape slides them back out.
  document.querySelectorAll('.storefront-product-pagination a').forEach(function (tab) {
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && (tab.matches(':hover') || tab === document.activeElement)) {
        tab.classList.add('bfsg-dismissed');
      }
    });
    tab.addEventListener('mouseenter', function () {
      tab.classList.remove('bfsg-dismissed');
    });
    tab.addEventListener('focus', function () {
      tab.classList.remove('bfsg-dismissed');
    });
  });

  // WOO-10 · WCAG 3.2.2 · Sorting submitted the form as soon as the selection changed (with the
  // keyboard on Windows: on every arrow key). The form now has a "Sort" button instead.
  if (window.jQuery) {
    window.jQuery(function ($) {
      $('.woocommerce-ordering').off('change', 'select.orderby');
    });
  }
})();
