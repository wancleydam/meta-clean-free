<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

// Grava por 180 dias a escolha sobre serviços do Google. Um cookie do servidor dura mais que um
// criado por JavaScript, que alguns navegadores apagam em uma semana.
header('Cache-Control: private, no-store');
header('X-Robots-Tag: noindex');
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST' || !Audit::mesmaOrigem()) {
    http_response_code(403);
    exit;
}
setcookie(SeoRuntime::COOKIE, 'e' . (int) !empty($_POST['stats']) . 'a' . (int) !empty($_POST['ads']), [
    'expires' => time() + 15_552_000,
    'path' => Audit::path(),
    'secure' => Audit::secure(),
    'httponly' => false, // lido por google.js
    'samesite' => 'Lax',
]);
http_response_code(204);
