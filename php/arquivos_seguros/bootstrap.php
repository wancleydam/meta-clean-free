<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

// Caminhos usados por todo o código. A pasta pública é informada por quem chama; no agendador
// (linha de comando) vale a pasta public_html ao lado desta.
define('MCF_PRIVATE_DIR', __DIR__);
define('MCF_CORE_DIR', __DIR__ . '/core');
defined('MCF_PUBLIC_DIR') || define('MCF_PUBLIC_DIR', dirname(__DIR__) . '/public_html');

ini_set('display_errors', '0');
// Tudo o que o PHP escreve sai na hora de Brasília. O banco grava em UTC; a conversão está em Hora.
date_default_timezone_set('America/Sao_Paulo');
spl_autoload_register(static function (string $classe): void {
    foreach (['/', '/admin/'] as $pasta) {
        $arquivo = MCF_CORE_DIR . $pasta . $classe . '.php';
        if (ctype_alpha($classe) && is_file($arquivo)) {
            require_once $arquivo;
            return;
        }
    }
});
