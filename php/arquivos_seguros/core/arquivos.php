<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

// robots.txt, sitemap.xml e ads.txt saem do painel, sem arquivos fixos na pasta pública.
[$texto, $tipo] = match ($_GET['f'] ?? '') {
    'robots' => [SeoRuntime::robots(), 'text/plain'],
    'sitemap' => [SeoRuntime::sitemap(), 'application/xml'],
    'ads' => [SeoRuntime::adsTxt(), 'text/plain'],
    default => ['', 'text/plain'],
};
header('Content-Type: ' . ($texto === '' ? 'text/plain' : $tipo) . '; charset=utf-8');
if ($texto === '') {
    http_response_code(404);
    exit('Não disponível.');
}
header('Cache-Control: public, max-age=3600');
echo $texto;
