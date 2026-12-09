# Custom check fixtures (T04)

Each check has a page with a known error and a "clean" page. The tests in
`packages/checks/src/checks.test.ts` must find exactly the listed error on the error page
and nothing on the clean page (the clean pages are also run with every check on desktop
and mobile).

| Check | Error page | Expected finding(s) | Clean page |
| --- | --- | --- | --- |
| keyboard (trap, 2.1.2) | `keyboard-trap-error.html` | `check-keyboard-trap #newsletter` | `keyboard-trap-clean.html` (dialog that Escape closes) |
| keyboard (unreachable, 2.1.1) | `keyboard-unreachable-error.html` | `#fake-button`, `#no-tab-link` | `keyboard-unreachable-clean.html` (tabs, radio group, disabled button) |
| keyboard (focus order, 2.4.3) | `focus-order-error.html` | `#jump` (tabindex="3") | `focus-order-clean.html` |
| focus-visible (2.4.7) | `focus-visible-error.html` | `#product-link`, `#filter` | `focus-visible-clean.html` (custom rings, hidden radio + styled label) |
| reflow-320 (1.4.10) | `reflow-error.html` | `#promo` (600 px wide), `#price` (cut), `#announcement` (hidden slide cut) | `reflow-clean.html` (ellipsis, scrolling table, carousel, closed drawer) |
| zoom-200 (1.4.4) | `zoom-error.html` | `#usp` (fixed height), `#card-title` (badge overlaps) | `zoom-clean.html` |
| lang (3.1.1) | `lang-error.html` | `html` (lang="en", German text) | `lang-clean.html` |
| skip-link (2.4.1) | `skip-link-error.html`, `skip-link-broken.html` | `body` (missing), `#skip` (target missing) | `skip-link-clean.html` |
| autoplay (1.4.2, 2.2.2) | `autoplay-error.html` | `#hero`, `#bg-video`, `#jingle` | `autoplay-clean.html` (pause button, controls, manual slider) |
| target-size (2.5.8, recommended) | `target-size-error.html` | `#minus`, `#plus` | `target-size-clean.html` (24 px, inline link, spaced, labelled checkbox) |

`dawn/` is a hand-written imitation of Shopify Dawn's home and product page (not a copy of
the theme), used for the manual review in `tasks/evidence/T04/dawn-manual-review.md`.
German texts in fixtures are test data, not client-facing.
