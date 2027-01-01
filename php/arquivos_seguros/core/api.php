<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

// Única ação pública que recebe dados: a mensagem de contato. Arquivos nunca passam por aqui.
header('Cache-Control: no-store, private');
header('X-Robots-Tag: noindex, nofollow');
header('Content-Type: application/json; charset=utf-8');

$audit = null;
$responder = static function (int $code, array $corpo = ['ok' => false]) use (&$audit): never {
    $audit?->safeRecord('api', 'contato', $code === 200 ? 'ok' : ($code === 429 ? 'limite' : ($code === 403 ? 'negado' : 'erro')), '/contato/', '', '', Audit::elapsed(), $code);
    http_response_code($code);
    echo json_encode($corpo);
    exit;
};

if (($_GET['action'] ?? '') !== 'contact') {
    $responder(404);
}
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    $responder(405);
}
if (!Audit::mesmaOrigem()) {
    $responder(403);
}
$texto = static fn(string $campo, int $max): string => is_string($_POST[$campo] ?? null) ? mb_substr(trim($_POST[$campo]), 0, $max) : '';
$nome = $texto('name', 120);
$email = $texto('email', 190);
$assunto = $texto('subject', 120);
$mensagem = $texto('message', 4001);
if (
    $_FILES || $texto('website', 10) !== '' || ($_POST['consent'] ?? '') !== '1'
    || !in_array($assunto, SeoRuntime::ASSUNTOS, true)
    || mb_strlen($nome) < 2 || !filter_var($email, FILTER_VALIDATE_EMAIL)
    || mb_strlen($mensagem) < 10 || mb_strlen($mensagem) > 4000
) {
    $responder(422);
}
$audit = Audit::optional();
if (!$audit || !Ajustes::sim('contato.ativo')) {
    $responder(503);
}
try {
    // Limites por endereço e no total. Sem eles, o formulário serviria para disparar e-mails a terceiros.
    if (!$audit->allowed('contato', 3, 3600) || !$audit->allowed('contato-total', 60, 3600, true)) {
        $responder(429);
    }
    $audit->sql(
        'INSERT INTO mcf_contatos (nome, email, assunto, mensagem, status, confirmacao_enviada, criado_em) VALUES (?, ?, ?, ?, ?, 0, UTC_TIMESTAMP())',
        [$nome, $email, $assunto, $mensagem, 'nova']
    );
    $id = (int) $audit->db->lastInsertId();
    try {
        // À parte: se a coluna ainda não existir, a mensagem já está guardada.
        $audit->sql('UPDATE mcf_contatos SET fuso = ? WHERE id = ?', [Hora::fusoValido($_POST['fuso'] ?? ''), $id]);
    } catch (PDOException) {
    }
    // Cada destinatário recebe no máximo uma confirmação por dia.
    $confirmado = ContactMailer::available($audit)
        && $audit->allowed('confirma:' . strtolower($email), 1, 86400, true)
        && $audit->allowed('confirma-total', 80, 86400, true)
        && ContactMailer::sendConfirmation($email, $nome, $audit)['sent'];
    if ($confirmado) {
        $audit->sql('UPDATE mcf_contatos SET confirmacao_enviada = 1 WHERE id = ?', [$id]);
    }
} catch (Throwable) {
    $responder(503);
}
$responder(200, ['ok' => true, 'confirmed' => $confirmado]);
