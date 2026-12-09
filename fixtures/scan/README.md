# Scanner fixtures (T03)

- `errors.html` has exactly four known WCAG errors: `color-contrast`, `label`,
  `image-alt`, `button-name`.
- `clean.html` is the same page with the four errors fixed; it must produce no findings.

The Shopify fixture shop in `../discover/shopify/` also carries a Shopify-style cookie
banner (`#shopify-pc__banner`) that the scanner must close with "Ablehnen".
