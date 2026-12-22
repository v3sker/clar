/** Where the PHP runtime lives. The files are copied from `php-wasm` by scripts/php-runtime.mjs. */
export const PHP_VERSION = "8.3";
export const PHP_RUNTIME_URL = "/php/8.3-0.2.0/php8.3-web.js";
/** A script that runs longer than this is stopped (infinite loop). */
export const PHP_TIMEOUT_SECONDS = 5;
