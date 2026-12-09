# Discovery fixtures (T02)

Hand-written, minimal pages that imitate the markup of each platform's default theme
(Shopify Dawn, WooCommerce + Storefront, Shopware 6 storefront). They are **not** copies
of real shops. `{{origin}}` is replaced by the test server's origin at runtime.

The integration test in `packages/discover/src/discover.test.ts` serves the `shopify/`
and `woocommerce/` folders as small local shops.
