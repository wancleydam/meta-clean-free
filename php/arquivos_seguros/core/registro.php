<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

// Recebe do navegador o fuso dele e as etapas da limpeza: {"fuso": "...", "eventos": [[...], ...]}.
// Só aceita códigos conhecidos: nunca texto livre.
header('Cache-Control: private, no-store');
header('X-Robots-Tag: noindex');

$sair = static function (int $code): never {
    http_response_code($code);
    exit;
};
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    $sair(405);
}
if ((!Audit::secure() && !Audit::local()) || !Audit::mesmaOrigem()) {
    $sair(403);
}
if (($_SERVER['CONTENT_TYPE'] ?? '') !== 'application/json') {
    $sair(415);
}
if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 8192) {
    $sair(413);
}
$corpo = json_decode((string) file_get_contents('php://input', false, null, 0, 8193), true, 5);
// O aplicativo que ainda não se atualizou manda só a lista de etapas.
$completo = is_array($corpo) && !array_is_list($corpo);
$lote = $completo ? ($corpo['eventos'] ?? null) : $corpo;
$fuso = $completo ? Hora::fusoValido($corpo['fuso'] ?? '') : '';
if (!is_array($lote) || !array_is_list($lote) || (!$lote && $fuso === '') || count($lote) > 40) {
    $sair(422);
}
foreach ($lote as &$linha) {
    if (!is_array($linha) || !array_is_list($linha) || !in_array(count($linha), [5, 6], true)) {
        $sair(422);
    }
    $linha += [5 => 0];
    [$op, $resultado, $ext, $id, $ms, $atras] = $linha;
    if (
        !in_array($op, Audit::BROWSER, true)
        || !is_string($resultado) || !isset(Audit::RESULTS[$resultado])
        || ($ext !== '' && !in_array($ext, Audit::FORMATS, true))
        || !is_string($id) || !preg_match('/\A[a-f0-9]{32}\z/', $id)
        || !is_int($ms) || $ms < 0 || $ms > 86400000
        || !is_int($atras) || $atras < 0 || $atras > 86400000
    ) {
        $sair(422);
    }
}
unset($linha);
$audit = Audit::optional();
if (!$audit) {
    $sair(204);
}
try {
    if (!$audit->allowed('eventos', 160)) {
        $sair(429);
    }
    $audit->db->beginTransaction();
    $audit->informarFuso($fuso);
    foreach ($lote as [$op, $resultado, $ext, $id, $ms, $atras]) {
        $audit->record('motor', $op, $resultado, '/', $ext, $id, $ms, null, 'navegador', $atras);
    }
    $audit->db->commit();
} catch (Throwable) {
    if ($audit->db->inTransaction()) {
        $audit->db->rollBack();
    }
    $sair(503);
}
$sair(204);
