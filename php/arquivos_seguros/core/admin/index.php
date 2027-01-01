<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

// Controlador do painel: sessão, conferência do formulário, ações e telas.
$nonce = base64_encode(random_bytes(16));
header('Cache-Control: private, no-store');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'none'; script-src 'self' 'nonce-$nonce'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");

$parar = static function (int $codigo, string $texto): never {
    http_response_code($codigo);
    header('Content-Type: text/plain; charset=utf-8');
    exit($texto);
};
if (!Audit::secure() && !Audit::local()) {
    $parar(403, 'Use HTTPS para abrir o painel.');
}
if (!in_array($_SERVER['REQUEST_METHOD'], ['GET', 'POST'], true)) {
    $parar(405, 'Método não aceito.');
}

session_name('MCFPAINEL');
session_set_cookie_params(['path' => Audit::path() . 'admin/', 'secure' => Audit::secure(), 'httponly' => true, 'samesite' => 'Strict']);
session_start(['use_strict_mode' => true, 'use_only_cookies' => true]) || $parar(503, 'O PHP não conseguiu abrir a sessão.');
$_SESSION['csrf'] ??= bin2hex(random_bytes(32));
$aviso = (string) ($_SESSION['aviso'] ?? '');
unset($_SESSION['aviso']);

$ir = static function (string $aviso = '', string $tela = ''): never {
    if ($aviso !== '') {
        $_SESSION['aviso'] = $aviso;
    }
    header('Location: ./' . ($tela !== '' ? '?t=' . $tela : ''), true, 303);
    exit;
};
$renovar = static function (): void {
    $_SESSION = [];
    session_regenerate_id(true);
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
};

$post = $_SERVER['REQUEST_METHOD'] === 'POST';
$acao = $post && is_string($_POST['acao_painel'] ?? null) ? $_POST['acao_painel'] : '';
$tela = is_string($_GET['t'] ?? null) ? $_GET['t'] : 'inicio';
$erro = '';

try {
    $audit = Audit::open();
    if (!$audit) {
        exit(Tela::render('ausente', $aviso, ''));
    }
    try {
        Setup::atualizar($audit);
    } catch (PDOException) {
        $parar(503, 'O banco não deixou atualizar as tabelas. Na hospedagem, dê todas as permissões ao usuário do banco e recarregue esta página.');
    }
    if (($_SESSION['versao'] ?? '') !== SeoRuntime::versao()) {
        // Depois de uma atualização, o navegador de quem administra esquece as páginas antigas.
        header('Clear-Site-Data: "cache"');
        $_SESSION['versao'] = SeoRuntime::versao();
    }

    if ($post) {
        foreach ($_POST as $valor) {
            is_string($valor) || $parar(400, 'Dados inválidos.');
        }
        if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin' || !hash_equals($_SESSION['csrf'], $_POST['csrf'] ?? '')) {
            $audit->safeRecord('painel', 'csrf', 'negado', '/admin/', '', '', null, 403);
            $parar(403, 'A página ficou aberta tempo demais. Volte e recarregue.');
        }
    }

    $conta = $audit->sql('SELECT email, segredo, revisao FROM mcf_conta WHERE id = 1')->fetch() ?: throw new RuntimeException('Conta ausente.');
    $dentro = ($_SESSION['revisao'] ?? null) === (int) $conta['revisao']
        && time() - $_SESSION['ativo'] < 1800 && time() - $_SESSION['inicio'] < 28800;
    if (!$dentro && isset($_SESSION['revisao'])) {
        $audit->record('painel', 'expirar', 'ok', '/admin/');
        $renovar();
        $ir('A sessão terminou. Entre de novo.');
    }

    // ---------- Antes de entrar ----------
    if (!$dentro) {
        $recuperar = isset($_GET['recuperar']) || $acao === 'recuperar';
        try {
            if ($acao === 'login') {
                if (!$audit->allowed('login', 8, 900) || !$audit->allowed('login-total', 150, 900, true)) {
                    $audit->record('painel', 'login', 'limite', '/admin/', '', '', null, 429);
                    http_response_code(429);
                    throw new DomainException('Muitas tentativas. Aguarde 15 minutos.');
                }
                $senha = $_POST['senha'] ?? '';
                // A senha é sempre verificada, para o tempo de resposta não revelar se o e-mail existe.
                $certa = strlen($senha) <= Setup::SENHA_MAX && password_verify($senha, $conta['segredo']);
                if (!$certa || !hash_equals($conta['email'], strtolower(trim($_POST['email'] ?? '')))) {
                    $audit->record('painel', 'login', 'negado', '/admin/', '', '', Audit::elapsed(), 401);
                    http_response_code(401);
                    throw new DomainException('E-mail ou senha incorretos.');
                }
                if (password_needs_rehash($conta['segredo'], PASSWORD_DEFAULT)) {
                    $audit->sql('UPDATE mcf_conta SET segredo = ? WHERE id = 1', [password_hash($senha, PASSWORD_DEFAULT)]);
                }
                $renovar();
                $_SESSION += ['revisao' => (int) $conta['revisao'], 'inicio' => time(), 'ativo' => time()];
                $audit->record('painel', 'login', 'ok', '/admin/', '', '', Audit::elapsed(), 303);
                $ir();
            }
            if ($acao === 'recuperar') {
                if (!$audit->allowed('recuperar', 10, 900)) {
                    throw new DomainException('Muitas tentativas. Aguarde 15 minutos.');
                }
                Setup::recuperar($audit, (string) ($_SESSION['codigo'] ?? ''), $_POST);
                $renovar();
                $ir('Novo acesso salvo. Entre com ele.');
            }
            if ($post) {
                $parar(403, 'Entre no painel.');
            }
        } catch (DomainException $e) {
            $erro = $e->getMessage();
        }
        exit(Tela::render($recuperar ? 'recuperar' : 'entrar', $aviso, $erro));
    }

    // ---------- Ações ----------
    $_SESSION['ativo'] = time();
    $senhaAtual = static function () use ($audit, $conta, $acao): void {
        if (!$audit->allowed('alterar', 8, 900) || !password_verify($_POST['atual'] ?? '', $conta['segredo'])) {
            $audit->record('painel', $acao, 'negado', '/admin/');
            throw new DomainException('A senha atual não confere.');
        }
    };
    $trocarConta = static function (string $email, string $hash) use ($audit, $conta, $acao, $renovar, $ir): never {
        $feito = $audit->sql('UPDATE mcf_conta SET email = ?, segredo = ?, revisao = revisao + 1 WHERE id = 1 AND revisao = ?', [$email, $hash, $conta['revisao']]);
        $feito->rowCount() === 1 || throw new DomainException('A conta mudou em outra janela. Recarregue e tente de novo.');
        $audit->record('painel', $acao, 'ok', '/admin/');
        $audit->history('conta.' . $acao, 'mcf_conta', $email);
        $renovar();
        $ir('Pronto. Todas as sessões foram encerradas.');
    };
    /** Cada ação devolve o aviso de sucesso e a tela para onde voltar. */
    $acoes = [
        'conta' => static function () use ($senhaAtual, $trocarConta): never {
            $senhaAtual();
            $trocarConta(...Setup::conta($_POST['email'] ?? '', $_POST['senha'] ?? '', $_POST['confirmar'] ?? ''));
        },
        'revogar' => static function () use ($senhaAtual, $trocarConta, $conta): never {
            $senhaAtual();
            $trocarConta($conta['email'], $conta['segredo']);
        },
        'filtrar' => static function () use ($audit, $ir): never {
            $filtros = ($_POST['limpar_filtros'] ?? '') === '1' ? [] : $_POST;
            foreach (['visitante', 'tarefa', 'ip'] as $campo) {
                if (isset($_POST['ver_' . $campo])) {
                    $filtros = [$campo => $_POST['ver_' . $campo]];
                }
            }
            $_SESSION['filtros'] = (new Report($audit, $filtros))->filters;
            $_SESSION['folha'] = max(1, (int) ($_POST['folha'] ?? 1));
            $ir('', 'relatorio');
        },
        'csv' => static fn(): never => (new Report($audit, $_POST))->csv(),
        'baixar_backup' => static fn(): never => Copia::baixar($audit, $_POST['nome'] ?? ''),
        'limpar' => static fn(): array => [Ui::num($audit->purge(5)) . ' registros vencidos removidos.', 'conta'],
        'salvar_seo_geral' => static fn(): array => [Marketing::salvarSeoGeral($audit, $_POST), 'seo'],
        'salvar_seo_pagina' => static fn(): array => [Marketing::salvarSeoPagina($audit, $_POST), 'seo'],
        'salvar_google' => static fn(): array => [Marketing::salvarGoogle($audit, $_POST), 'google'],
        'salvar_adsense' => static fn(): array => [Marketing::salvarAdsense($audit, $_POST), 'adsense'],
        'revisar_guia' => static fn(): array => [Revisao::aprovarUm($audit, $_POST), 'revisao'],
        'revisar_todos' => static fn(): array => [Revisao::aprovarTodos($audit), 'revisao'],
        'salvar_contato_status' => static fn(): array => [TelaContato::salvarAtivo($audit, $_POST), 'contato'],
        'contato_status_msg' => static fn(): array => [TelaContato::alterarStatus($audit, $_POST), 'contato'],
        'contato_apagar_msg' => static fn(): array => [TelaContato::apagar($audit, $_POST), 'contato'],
        'salvar_smtp' => static fn(): array => [TelaSmtp::salvar($audit, $_POST), 'smtp'],
        'testar_smtp' => static fn(): array => [TelaSmtp::testar($audit), 'smtp'],
        'salvar_temas' => static fn(): array => [TelaTemas::salvar($audit, $_POST), 'temas'],
        'salvar_criador' => static fn(): array => [TelaCriador::salvar($audit, $_POST), 'criador'],
        'salvar_config' => static fn(): array => [Configuracoes::salvar($audit, $_POST), 'config'],
        'confirmar_chave' => static fn(): array => [Copia::confirmarChave($audit), 'copias'],
        'criar_backup' => static fn(): array => ['Backup criado e conferido: ' . Copia::criar($audit) . '.', 'copias'],
        'apagar_backup' => static fn(): array => [Copia::apagar($audit, $_POST['nome'] ?? ''), 'copias'],
        'restaurar_backup' => static fn(): array => [Copia::restaurar($audit, $_POST['nome'] ?? '', $_POST['chave'] ?? ''), 'copias'],
        'executar_rotina' => static fn(): array => [Rotina::executar($audit), 'diagnostico'],
    ];
    if ($acao === 'sair') {
        $audit->record('painel', 'sair', 'ok', '/admin/');
        $renovar();
        $ir('Você saiu do painel.');
    }
    if ($post) {
        isset($acoes[$acao]) || $parar(400, 'Ação desconhecida.');
        try {
            $ir(...$acoes[$acao]());
        } catch (DomainException $e) {
            // O formulário volta com a mensagem, na mesma tela.
            $erro = $e->getMessage();
        }
    }

    // ---------- Telas ----------
    /** tela => [título, explicação, corpo, coluna estreita, ações do topo] */
    $telas = [
        'inicio' => static fn(): array => ['Visão geral', 'O que falta fazer e o movimento dos últimos 30 dias.', VisaoGeral::render($audit), false, ''],
        'relatorio' => static fn(): array => Report::tela($audit),
        'contato' => static fn(): array => ['Mensagens', 'O que os visitantes escreveram na página de contato.', TelaContato::render($audit), false, ''],
        'seo' => static fn(): array => ['Buscadores', 'Título, descrição e visibilidade de cada página.', Marketing::seo($audit), !empty($_GET['rota']), ''],
        'google' => static fn(): array => ['Google e verificações', 'Search Console, Analytics, Bing e Meta.', Marketing::google($audit), true, ''],
        'adsense' => static fn(): array => ['AdSense', 'Situação da conta, posições dos anúncios e ads.txt.', Marketing::adsense($audit), true, ''],
        'utm' => static fn(): array => ['Links de campanha', 'Monte endereços que mostram no Analytics de onde veio a visita.', Utm::render($audit), true, ''],
        'revisao' => static fn(): array => ['Revisão dos guias', 'Só guias aprovados na versão atual podem exibir anúncios.', Revisao::render($audit), false, ''],
        'temas' => static fn(): array => ['Aparência', 'Cores do site e enfeites de datas comemorativas.', TelaTemas::render($audit), false, ''],
        'criador' => static fn(): array => ['Assinatura', 'Crédito do desenvolvedor no topo e no rodapé.', TelaCriador::render($audit), true, ''],
        'config' => static fn(): array => ['Configurações', 'Identidade do site, endereço oficial, proxy e backups.', Configuracoes::render($audit), true, ''],
        'smtp' => static fn(): array => ['E-mail', 'Confirmação automática para quem escreve no contato.', TelaSmtp::render($audit), true, ''],
        'copias' => static fn(): array => ['Backups', 'Cópias cifradas das configurações, guardadas na pasta privada.', Copia::render($audit), true, ''],
        'diagnostico' => static fn(): array => ['Diagnóstico', 'Saúde do servidor e da rotina diária.', Diagnostico::render($audit), false, ''],
        'conta' => static fn(): array => ['Minha conta', 'E-mail, senha e sessões abertas.', Configuracoes::conta($conta['email']), true, ''],
    ];
    if (!isset($telas[$tela])) {
        $tela = 'inicio';
    }
    if (!$post && $tela === 'inicio' && $audit->allowed('abrir', 90)) {
        $audit->record('painel', 'abrir', 'ok', '/admin/');
    }
    [$titulo, $explicacao, $corpo, $estreita, $topo] = $telas[$tela]();
    echo Moldura::render($tela, $titulo, $corpo, $conta['email'], $aviso, $erro, $nonce, VisaoGeral::badges($audit), $explicacao, $topo, $estreita);
} catch (Throwable $e) {
    error_log('Meta Clean Free, painel: ' . $e->getMessage() . ' em ' . basename($e->getFile()) . ':' . $e->getLine());
    $parar(503, 'O painel não abriu. Confira o banco de dados e a pasta arquivos_seguros. O motivo está no registro de erros do PHP.');
}
