<?php
// Descarga en el servidor las imágenes de Wikimedia Commons de lista.json (solo upload.wikimedia.org)
// a assets/img/<clave>.jpg (máx. 1200 px). Cada visita hace una tanda; se puede repetir hasta que diga «Faltan: 0».
// Guarda la URL de origen en <clave>.src: si la foto de una clave cambia en lista.json, se vuelve a bajar.
header('Content-Type: text/plain; charset=utf-8');
@set_time_limit(90);
$L = json_decode(file_get_contents(__DIR__ . '/lista.json'), true) ?: [];
$F = is_file(__DIR__ . '/forzar.json') ? (json_decode(file_get_contents(__DIR__ . '/forzar.json'), true) ?: []) : [];
$dir = realpath(__DIR__ . '/../assets/img');
$hechas = 0; $fallos = []; $t0 = time();
function al_dia($dir, $k, $url, $F) {
    $dest = "$dir/$k.jpg"; $src = "$dir/$k.src";
    if (!is_file($dest)) return false;
    if (is_file($src)) return trim(file_get_contents($src)) === $url;
    return !in_array($k, $F, true);
}
foreach ($L as $k => $url) {
    if (!preg_match('/^[a-z0-9-]+$/', $k) || strpos($url, 'https://upload.wikimedia.org/') !== 0) continue;
    if (al_dia($dir, $k, $url, $F)) continue;
    if (time() - $t0 > 40) break;
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_TIMEOUT => 60,
        CURLOPT_USERAGENT => 'DermatolopediaImages/1.0 (https://dermatolopedia.org/)']);
    $b = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
    if ($code != 200 || !$b) { $fallos[] = "$k ($code)"; if ($code == 429) { sleep(20); } continue; }
    $im = @imagecreatefromstring($b);
    if (!$im) { $fallos[] = "$k (formato)"; continue; }
    $w = imagesx($im); $h = imagesy($im);
    $nw = min(1200, $w); $nh = (int)round($h * $nw / $w);
    $out = imagecreatetruecolor($nw, $nh);
    imagefill($out, 0, 0, imagecolorallocate($out, 255, 255, 255));
    imagecopyresampled($out, $im, 0, 0, 0, 0, $nw, $nh, $w, $h);
    imageinterlace($out, true);
    if (imagejpeg($out, "$dir/$k.jpg", 84)) { file_put_contents("$dir/$k.src", $url); $hechas++; }
    usleep(800000);
}
$faltan = 0; foreach ($L as $k => $u) if (!al_dia($dir, $k, $u, $F)) $faltan++;
echo "Hechas ahora: $hechas\nFaltan: $faltan\n" . ($fallos ? "Fallos: " . implode(', ', $fallos) . "\n" : "");
