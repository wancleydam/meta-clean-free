<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

// Para o agendador da hospedagem: php /caminho/arquivos_seguros/rotina.php
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require __DIR__ . '/bootstrap.php';
try {
    $audit = Audit::open() ?? throw new RuntimeException('O sistema ainda não foi instalado.');
    echo Rotina::executar($audit), PHP_EOL;
} catch (Throwable $e) {
    fwrite(STDERR, 'Rotina não concluída: ' . $e->getMessage() . PHP_EOL);
    exit(1);
}
