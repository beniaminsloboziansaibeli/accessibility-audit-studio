<?php
/**
 * Storefront child theme: loads the parent styles, then the accessibility fixes in style.css.
 */

add_action('wp_enqueue_scripts', function () {
    wp_enqueue_style(
        'storefront-child',
        get_stylesheet_uri(),
        ['storefront-style', 'storefront-woocommerce-style'],
        wp_get_theme()->get('Version')
    );
    wp_enqueue_script(
        'storefront-child-a11y',
        get_stylesheet_directory_uri() . '/js/a11y.js',
        ['jquery', 'woocommerce'],
        wp_get_theme()->get('Version'),
        true
    );
}, 20);

/**
 * WOO-12 · WCAG 2.4.4 · Product list pagination: the previous/next links were named only
 * "←" / "→". They now also say where they lead (hidden text, the arrows stay as they are).
 */
add_filter('woocommerce_pagination_args', function (array $args): array {
    $args['prev_text'] = '&larr;<span class="screen-reader-text">' . esc_html__('Previous page', 'storefront-child') . '</span>';
    $args['next_text'] = '&rarr;<span class="screen-reader-text">' . esc_html__('Next page', 'storefront-child') . '</span>';
    return $args;
});
