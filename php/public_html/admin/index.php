<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

const MCF_ROTA = '/admin/';
define('MCF_PUBLIC_DIR', dirname(__DIR__));
require_once dirname(__DIR__, 2) . '/arquivos_seguros/bootstrap.php';
require_once MCF_CORE_DIR . '/admin/index.php';
