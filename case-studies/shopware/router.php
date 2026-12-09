<?php
// Router for PHP's built-in server: existing files under public/ (theme CSS/JS, media) are
// served as they are, everything else goes to Shopware's front controller.
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if ($path !== '/' && is_file($_SERVER['DOCUMENT_ROOT'] . $path)) {
    return false;
}
$_SERVER['SCRIPT_FILENAME'] = $_SERVER['DOCUMENT_ROOT'] . '/index.php';
$_SERVER['SCRIPT_NAME'] = '/index.php';
require $_SERVER['SCRIPT_FILENAME'];
