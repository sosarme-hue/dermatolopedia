<?php
// Descarga en el servidor las imágenes de Wikimedia Commons de lista.json (solo upload.wikimedia.org)
// a assets/img/<clave>.jpg (máx. 960 px). Cada visita hace una tanda; se puede repetir hasta que diga «Faltan: 0».
header('Content-Type: text/plain; charset=utf-8');
@set_time_limit(90);
$L = json_decode(file_get_contents(__DIR__ . '/lista.json'), true) ?: [];
$dir = realpath(__DIR__ . '/../assets/img');
$hechas = 0; $fallos = []; $t0 = time();
foreach ($L as $k => $url) {
    if (!preg_match('/^[a-z0-9-]+$/', $k) || strpos($url, 'https://upload.wikimedia.org/') !== 0) continue;
    $dest = "$dir/$k.jpg";
    if (is_file($dest)) continue;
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
    if (imagejpeg($out, $dest, 84)) $hechas++;
    usleep(800000);
}
$faltan = 0; foreach ($L as $k => $u) if (!is_file("$dir/$k.jpg")) $faltan++;
echo "Hechas ahora: $hechas\nFaltan: $faltan\n" . ($fallos ? "Fallos: " . implode(', ', $fallos) . "\n" : "");
