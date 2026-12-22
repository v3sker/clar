/**
 * The PHP that runs before the student's script: it plays the part of the web
 * server, filling the superglobals from the request, and reports status,
 * headers and session when the request ends.
 *
 * `exit` skips shutdown functions in this build but still runs destructors, so
 * the report is written by whichever comes; it also closes the session, which
 * PHP itself would save without its values after `exit`. Everything stays on one line and inside a
 * closure: line numbers and the student's variables are untouched.
 */
import type { EngineInput } from "./types";

export const APP = "/app";
export const SESSIONS = "/tmp/clar-sessions";
export const REPORT = "/tmp/clar-report.json";

/** mbstring is a separate 1 MB extension; the course needs only these functions. */
const MBSTRING = `
if (!function_exists('mb_strlen')) {
  function mb_strlen(string $string, ?string $encoding = null): int { return (int) preg_match_all('/./us', $string); }
  function mb_substr(string $string, int $start, ?int $length = null, ?string $encoding = null): string { preg_match_all('/./us', $string, $m); return implode('', array_slice($m[0], $start, $length)); }
  function mb_strtoupper(string $string, ?string $encoding = null): string { return strtr(strtoupper($string), ['ă'=>'Ă','â'=>'Â','î'=>'Î','ș'=>'Ș','ț'=>'Ț']); }
  function mb_strtolower(string $string, ?string $encoding = null): string { return strtr(strtolower($string), ['Ă'=>'ă','Â'=>'â','Î'=>'î','Ș'=>'ș','Ț'=>'ț']); }
}`;

const SERVER = `
(function () {
  ini_set('display_errors', '1'); ini_set('html_errors', '0'); error_reporting(E_ALL);
  ini_set('session.save_path', '${SESSIONS}'); ini_set('session.gc_probability', '0');
  date_default_timezone_set('Europe/Chisinau'); header_remove('X-Powered-By');
  $r = json_decode(base64_decode('__REQUEST__'), true);
  parse_str($r['query'], $_GET);
  $_POST = []; if ($r['method'] === 'POST') parse_str($r['body'], $_POST);
  $_COOKIE = []; foreach (array_filter(explode('; ', $r['cookie'])) as $c) { [$n, $v] = explode('=', $c, 2) + [1 => '']; $_COOKIE[$n] = urldecode($v); }
  $_REQUEST = $_POST + $_GET; $_FILES = [];
  $path = strtok($r['uri'], '?');
  $_SERVER = ['REQUEST_METHOD' => $r['method'], 'REQUEST_URI' => $r['uri'], 'QUERY_STRING' => $r['query'], 'SCRIPT_NAME' => $path === '/' ? '/index.php' : $path, 'PHP_SELF' => $path === '/' ? '/index.php' : $path, 'SCRIPT_FILENAME' => '${APP}/' . $r['script'], 'DOCUMENT_ROOT' => dirname('${APP}/' . $r['script']), 'HTTP_HOST' => 'localhost:8000', 'SERVER_NAME' => 'localhost', 'SERVER_PORT' => '8000', 'SERVER_PROTOCOL' => 'HTTP/1.1', 'REMOTE_ADDR' => '127.0.0.1', 'HTTP_USER_AGENT' => 'Clar', 'REQUEST_TIME' => time(), 'REQUEST_TIME_FLOAT' => microtime(true)] + ($r['method'] === 'POST' ? ['CONTENT_TYPE' => 'application/x-www-form-urlencoded', 'CONTENT_LENGTH' => (string) strlen($r['body'])] : []) + ($r['cookie'] !== '' ? ['HTTP_COOKIE' => $r['cookie']] : []);
  final class __ClarReport {
    public static ?self $keep = null; public static bool $done = false;
    public static function write(): void { file_put_contents('${REPORT}', json_encode(['status' => http_response_code() ?: 200, 'headers' => headers_list(), 'id' => session_status() === PHP_SESSION_ACTIVE ? session_id() : '', 'data' => $_SESSION ?? null], JSON_INVALID_UTF8_SUBSTITUTE | JSON_PARTIAL_OUTPUT_ON_ERROR)); if (session_status() === PHP_SESSION_ACTIVE) session_write_close(); }
    public function __destruct() { if (!self::$done) self::write(); }
  }
  __ClarReport::$keep = new __ClarReport();
  register_shutdown_function(function () { register_shutdown_function(function () { __ClarReport::write(); __ClarReport::$done = true; }); });
  chdir(dirname('${APP}/' . $r['script']));
})();`;

const oneLine = (php: string) => php.trim().replace(/\n\s*/g, " ");

const base64 = (text: string) => {
  let bin = "";
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
  return btoa(bin);
};

/** The complete program for one request. */
export function buildProgram(input: EngineInput): string {
  const { script, method, uri, query, body, cookie } = input;
  const request = base64(JSON.stringify({ script, method, uri, query, body, cookie }));
  return `<?php ${oneLine(MBSTRING)} ${oneLine(SERVER).replace("__REQUEST__", request)} require '${APP}/${script.replace(/['\\]/g, "\\$&")}';`;
}
