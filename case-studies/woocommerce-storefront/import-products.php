<?php
/**
 * Imports WooCommerce's own sample_products.csv with the core CSV importer.
 * The WXR sample file loses the global attributes (pa_color, pa_size), which leaves
 * variable products without options; the CSV importer creates them.
 */
require '/wordpress/wp-load.php';
require_once ABSPATH . 'wp-admin/includes/admin.php';
require_once WC_ABSPATH . 'includes/admin/importers/class-wc-product-csv-importer-controller.php';
require_once WC_ABSPATH . 'includes/import/class-wc-product-csv-importer.php';

wp_set_current_user(1);
$file = WC_ABSPATH . 'sample-data/sample_products.csv';

$headers = WC_Product_CSV_Importer_Controller::get_importer($file, ['lines' => 1])->get_raw_keys();
$controller = new WC_Product_CSV_Importer_Controller();
$auto = (new ReflectionMethod($controller, 'auto_map_columns'))->invoke($controller, $headers, false);

// The importer works in batches (it stops after ~20 s or at 90% memory), like the admin UI.
$result = ['imported' => [], 'failed' => [], 'skipped' => [], 'updated' => []];
$position = 0;
do {
    $importer = WC_Product_CSV_Importer_Controller::get_importer($file, [
        'mapping' => ['from' => $headers, 'to' => array_values($auto)],
        'parse' => true,
        'lines' => -1,
        'start_pos' => $position,
        'update_existing' => false,
    ]);
    foreach ($importer->import() as $key => $items) {
        $result[$key] = array_merge($result[$key] ?? [], $items);
    }
    $position = $importer->get_file_position();
} while ($importer->get_percent_complete() < 100);
$log = fopen(WP_CONTENT_DIR . '/import-products.log', 'w');
fprintf(
    $log,
    "imported %d, failed %d, skipped %d\n",
    count($result['imported']),
    count($result['failed']),
    count($result['skipped'])
);
foreach (array_merge($result['failed'], $result['skipped']) as $e) {
    if (is_wp_error($e)) fwrite($log, $e->get_error_message() . "\n");
}
fclose($log);
printf(
    "imported %d, failed %d, skipped %d\n",
    count($result['imported']) + count($result['imported_variations'] ?? []),
    count($result['failed']),
    count($result['skipped'])
);
foreach ($result['failed'] as $e) echo is_wp_error($e) ? $e->get_error_message() . "\n" : '';
