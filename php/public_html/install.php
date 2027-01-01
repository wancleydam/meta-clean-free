<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

// Instalação em uma tela: cria as tabelas, a conta do painel e o arquivo de configuração.
define('MCF_PUBLIC_DIR', __DIR__);
$bootstrap = dirname(__DIR__) . '/arquivos_seguros/bootstrap.php';
if (!is_file($bootstrap)) {
    http_response_code(500);
    exit('Envie a pasta arquivos_seguros para o mesmo nível de public_html e abra esta página de novo.');
}
require_once $bootstrap;

session_set_cookie_params(['secure' => Audit::secure(), 'httponly' => true, 'samesite' => 'Strict']);
session_start(['use_strict_mode' => true]);
$_SESSION['csrf'] ??= bin2hex(random_bytes(32));
$nonce = base64_encode(random_bytes(16));
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header("Content-Security-Policy: default-src 'none'; style-src 'nonce-$nonce'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");

$h = static fn(mixed $s): string => htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
$post = ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST';
$valido = $post && is_string($_POST['csrf'] ?? null) && hash_equals($_SESSION['csrf'], $_POST['csrf']);
$instalado = is_file(Audit::configPath());

if ($instalado && $valido && ($_POST['acao'] ?? '') === 'apagar') {
    @unlink(__FILE__);
    header('Location: ./admin/', true, 303);
    exit;
}

$requisitos = [
    'PHP 8.1 ou mais novo (atual: ' . PHP_VERSION . ')' => PHP_VERSION_ID >= 80100,
    'Extensão pdo_mysql' => extension_loaded('pdo_mysql'),
    'Extensão mbstring' => extension_loaded('mbstring'),
    'Extensão openssl' => extension_loaded('openssl'),
    'Permissão de escrita em arquivos_seguros/' => is_writable(MCF_PRIVATE_DIR),
    'Endereço com HTTPS' => Audit::secure() || Audit::local(),
];
$faltam = array_keys(array_filter($requisitos, static fn(bool $ok): bool => !$ok));
$campo = static fn(string $nome, string $padrao = ''): string => is_string($_POST[$nome] ?? null) ? trim($_POST[$nome]) : $padrao;
$erro = '';
$pronto = false;

if ($post && !$instalado) {
    try {
        if (!$valido) {
            throw new DomainException('A página ficou aberta tempo demais. Confira os dados e envie de novo.');
        }
        if ($faltam) {
            throw new DomainException('Resolva os requisitos pendentes antes de instalar.');
        }
        [$email, $hash] = Setup::conta($campo('email'), (string) ($_POST['senha'] ?? ''), (string) ($_POST['repetir'] ?? ''));
        if (($_POST['senha'] ?? '') === ($_POST['banco_senha'] ?? '')) {
            throw new DomainException('Use uma senha para o painel diferente da senha do banco.');
        }
        $site = Audit::secure() ? 'https://' . preg_replace('/[^a-z0-9.:-]/i', '', (string) $_SERVER['HTTP_HOST']) . Audit::path() : '';
        Setup::instalar([
            'host' => $campo('host', 'localhost'),
            'porta' => $campo('porta', '3306'),
            'base' => $campo('base'),
            'usuario' => $campo('usuario'),
            'senha' => (string) ($_POST['banco_senha'] ?? ''),
            'chave' => bin2hex(random_bytes(32)),
        ], $email, $hash, $site);
        $instalado = $pronto = true;
    } catch (DomainException $e) {
        $erro = $e->getMessage();
    } catch (PDOException $e) {
        $erro = match ((int) $e->getCode()) {
            1045 => 'O banco recusou o usuário ou a senha.',
            1049 => 'O banco de dados informado não existe.',
            1044, 1142 => 'O usuário não tem permissão para criar tabelas nesse banco.',
            2002 => 'Não foi possível conectar ao servidor do banco. Confira servidor e porta.',
            default => 'O banco de dados recusou a instalação (código ' . $e->getCode() . ').',
        };
    } catch (Throwable $e) {
        $erro = $e->getMessage();
    }
}
$csrf = '<input type="hidden" name="csrf" value="' . $h($_SESSION['csrf']) . '">';
?>
<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Instalar o Meta Clean Free</title>
<style nonce="<?= $h($nonce) ?>">
*{box-sizing:border-box}
body{margin:0;padding:32px 16px;background:#f5f9ff;color:#12213e;font:16px/1.6 system-ui,sans-serif}
main{max-width:520px;margin:auto;padding:28px;border:1px solid #dde5f2;border-radius:18px;background:#fff}
h1{margin:0 0 6px;font-size:1.6rem;line-height:1.2}
h2{margin:26px 0 0;font-size:1.05rem}
p{margin:0 0 14px;color:#4d5f7c}
form{display:grid;gap:14px}
label{display:grid;gap:5px;font-weight:600}
small{font-weight:400;color:#4d5f7c}
input{width:100%;min-height:46px;padding:10px 13px;border:1px solid #8593ab;border-radius:10px;font:inherit}
button,.botao{display:block;width:100%;margin-top:8px;padding:13px;border:2px solid #225ee8;border-radius:12px;background:#225ee8;color:#fff;font:650 1rem system-ui,sans-serif;text-align:center;text-decoration:none;cursor:pointer}
.leve{background:#fff;color:#2058da}
.par{display:grid;grid-template-columns:2fr 1fr;gap:12px}
.aviso{margin:14px 0;padding:12px 15px;border-radius:12px;background:#fdecef;color:#8c1a33}
.certo{background:#e6f5f0;color:#075a44}
ul{margin:6px 0 0;padding-left:20px}
summary{cursor:pointer;font-weight:600}
details>.par{margin-top:12px}
:focus-visible{outline:3px solid #2058da;outline-offset:2px}
</style>
</head>
<body>
<main>
<h1>Meta Clean Free</h1>
<?php if ($instalado): ?>
<div class="aviso certo" role="status"><?= $pronto ? 'Instalação concluída.' : 'O sistema já está instalado.' ?> Apague este instalador antes de continuar.</div>
<form method="post"><?= $csrf ?><input type="hidden" name="acao" value="apagar"><button>Apagar instalador e abrir o painel</button></form>
<a class="botao leve" href="./admin/">Abrir o painel sem apagar</a>
<?php else: ?>
<p>Crie antes um banco MySQL ou MariaDB vazio na sua hospedagem. O resto é feito aqui.</p>
<?php if ($faltam): ?><div class="aviso" role="alert">Falta no servidor:<ul><?php foreach ($faltam as $f): ?><li><?= $h($f) ?></li><?php endforeach ?></ul></div><?php endif ?>
<?php if ($erro !== ''): ?><div class="aviso" role="alert"><?= $h($erro) ?></div><?php endif ?>
<form method="post" autocomplete="off"><?= $csrf ?>
<h2>Banco de dados</h2>
<label>Nome do banco<input name="base" required maxlength="64" value="<?= $h($campo('base')) ?>"></label>
<label>Usuário<input name="usuario" required maxlength="80" value="<?= $h($campo('usuario')) ?>"></label>
<label>Senha<input name="banco_senha" type="password" required autocomplete="off"></label>
<details<?= $campo('host', 'localhost') !== 'localhost' || $campo('porta', '3306') !== '3306' ? ' open' : '' ?>><summary>Servidor e porta</summary><div class="par">
<label>Servidor<input name="host" required value="<?= $h($campo('host', 'localhost')) ?>"></label>
<label>Porta<input name="porta" required inputmode="numeric" value="<?= $h($campo('porta', '3306')) ?>"></label></div></details>
<h2>Conta do painel</h2>
<label>E-mail<input name="email" type="email" required maxlength="190" autocomplete="username" value="<?= $h($campo('email')) ?>"></label>
<label>Senha<input name="senha" type="password" required minlength="<?= Setup::SENHA_MIN ?>" maxlength="<?= Setup::SENHA_MAX ?>" autocomplete="new-password"><small>Pelo menos <?= Setup::SENHA_MIN ?> caracteres.</small></label>
<label>Repita a senha<input name="repetir" type="password" required minlength="<?= Setup::SENHA_MIN ?>" maxlength="<?= Setup::SENHA_MAX ?>" autocomplete="new-password"></label>
<button>Instalar</button></form>
<?php endif ?>
</main>
</body>
</html>
