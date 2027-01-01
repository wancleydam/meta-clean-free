<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** E-mail de confirmação do contato, por SMTP com TLS e certificado conferidos. */
final class ContactMailer
{
    private const ESPERA = 12; // segundos por resposta

    /** Gmail configurado no painel ou, em servidores próprios, um SMTP definido por variáveis de ambiente. */
    public static function smtpConfig(?Audit $audit = null): ?array
    {
        if (!extension_loaded('openssl')) {
            return null;
        }
        $host = trim((string) getenv('SMTP_HOST'));
        if ($host !== '') {
            $de = trim((string) getenv('CONTACT_SENDER_EMAIL'));
            return filter_var($de, FILTER_VALIDATE_EMAIL) ? [
                'host' => $host,
                'portas' => [(int) (getenv('SMTP_PORT') ?: 587) => getenv('SMTP_SECURE') === 'ssl' ? 'ssl' : 'tls'],
                'usuario' => (string) getenv('SMTP_USERNAME'),
                'senha' => (string) getenv('SMTP_PASSWORD'),
                'de' => $de,
            ] : null;
        }
        $email = trim(Ajustes::texto('smtp.google_email', $audit));
        $senha = Ajustes::segredo('smtp.google_senha', $audit);
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($senha) !== 16) {
            return null;
        }
        return [
            'host' => 'smtp.gmail.com',
            'portas' => match (Ajustes::texto('smtp.google_porta', $audit)) {
                '465' => [465 => 'ssl'],
                '587' => [587 => 'tls'],
                default => [465 => 'ssl', 587 => 'tls'],
            },
            'usuario' => $email,
            'senha' => $senha,
            'de' => $email,
        ];
    }

    public static function available(?Audit $audit = null): bool
    {
        return self::smtpConfig($audit) !== null;
    }

    /** Avisa o visitante que a mensagem chegou. Devolve ['sent' => bool, 'error' => string]. */
    public static function sendConfirmation(string $para, string $nome = '', ?Audit $audit = null): array
    {
        if (!filter_var($para, FILTER_VALIDATE_EMAIL)) {
            return ['sent' => false, 'error' => 'E-mail do visitante inválido.'];
        }
        // O texto do visitante não é repetido: o formulário não pode servir para enviar spam a terceiros.
        $nome = trim($nome);
        $nome = preg_match("/\A[\p{L}][\p{L} '-]{1,39}\z/u", $nome) ? ' ' . $nome : '';
        $site = Ajustes::texto('site.nome', $audit);
        return self::enviar($audit, $para, 'Confirmação de contato - ' . $site, [
            "Olá{$nome},",
            '',
            "Recebemos a sua mensagem enviada pelo site $site.",
            'Vamos responder por este e-mail assim que possível.',
            '',
            'Se você não escreveu para nós, ignore este aviso. Nenhum cadastro foi criado.',
        ]);
    }

    /** Envia um e-mail de teste para a própria conta configurada. */
    public static function testarSmtp(?Audit $audit = null): array
    {
        return self::enviar($audit, '', 'Teste de envio - ' . Ajustes::texto('site.nome', $audit), [
            'Se você recebeu este e-mail, a confirmação automática do contato está funcionando.',
        ]);
    }

    private static function enviar(?Audit $audit, string $para, string $assunto, array $linhas): array
    {
        $cfg = self::smtpConfig($audit);
        if ($cfg === null) {
            return ['sent' => false, 'error' => 'Preencha o e-mail do Google e a senha de app e salve antes de testar.'];
        }
        $para = $para ?: $cfg['de'];
        $dominio = substr(strrchr($cfg['de'], '@'), 1);
        $cabecalho = static fn(string $texto): string => mb_encode_mimeheader(str_replace(["\r", "\n", "\0"], '', $texto), 'UTF-8', 'B', "\r\n");
        $mensagem = implode("\r\n", [
            'Date: ' . date('r'),
            'Message-ID: <mcf-' . bin2hex(random_bytes(8)) . '@' . $dominio . '>',
            'To: ' . $para,
            'From: ' . $cabecalho(Ajustes::texto('site.nome', $audit)) . ' <' . $cfg['de'] . '>',
            'Subject: ' . $cabecalho($assunto),
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: 8bit',
            '',
            ...$linhas,
        ]);
        $conexao = null;
        try {
            [$conexao, $modo] = self::conectar($cfg);
            self::conversar($conexao, $modo, $cfg, $dominio, $para, $mensagem);
            return ['sent' => true, 'error' => ''];
        } catch (RuntimeException $e) {
            return ['sent' => false, 'error' => $e->getMessage()];
        } finally {
            if ($conexao) {
                fclose($conexao);
            }
        }
    }

    /** Usa a primeira porta que responder: muitas hospedagens bloqueiam uma das duas. */
    private static function conectar(array $cfg): array
    {
        $contexto = stream_context_create(['ssl' => ['peer_name' => $cfg['host'], 'verify_peer' => true, 'verify_peer_name' => true]]);
        foreach ($cfg['portas'] as $porta => $modo) {
            $endereco = ($modo === 'ssl' ? 'ssl://' : 'tcp://') . $cfg['host'] . ':' . $porta;
            $conexao = @stream_socket_client($endereco, $codigo, $motivo, self::ESPERA, STREAM_CLIENT_CONNECT, $contexto);
            if ($conexao) {
                stream_set_timeout($conexao, self::ESPERA);
                return [$conexao, $modo];
            }
        }
        throw new RuntimeException('Sem conexão com ' . $cfg['host'] . ' na porta ' . implode(' ou ', array_keys($cfg['portas'])) . '. Pergunte à hospedagem se ela está liberada.');
    }

    /** @param resource $conexao */
    private static function conversar($conexao, string $modo, array $cfg, string $dominio, string $para, string $mensagem): void
    {
        $dizer = static function (?string $linha, string $espera, string $etapa) use ($conexao): void {
            if ($linha !== null) {
                fwrite($conexao, $linha . "\r\n");
            }
            do {
                $resposta = (string) fgets($conexao, 1024);
            } while (($resposta[3] ?? '') === '-');
            if (!str_starts_with($resposta, $espera)) {
                throw new RuntimeException($etapa . ' não foi aceito pelo servidor de e-mail. Resposta: ' . (trim($resposta) ?: 'nenhuma') . '.');
            }
        };
        $dizer(null, '220', 'A conexão');
        $dizer('EHLO ' . $dominio, '250', 'O cumprimento');
        if ($modo === 'tls') {
            $dizer('STARTTLS', '220', 'O início da criptografia');
            // Nada pode chegar em texto aberto depois deste ponto.
            if (stream_get_meta_data($conexao)['unread_bytes'] > 0 || !@stream_socket_enable_crypto($conexao, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)) {
                throw new RuntimeException('O servidor de e-mail não aceitou uma conexão cifrada válida.');
            }
            $dizer('EHLO ' . $dominio, '250', 'O cumprimento cifrado');
        }
        if ($cfg['usuario'] !== '') {
            $dizer('AUTH LOGIN', '334', 'O início do acesso');
            $dizer(base64_encode($cfg['usuario']), '334', 'O usuário');
            $dizer(base64_encode($cfg['senha']), '235', 'O usuário ou a senha de app');
        }
        $dizer('MAIL FROM:<' . $cfg['de'] . '>', '250', 'O remetente');
        $dizer('RCPT TO:<' . $para . '>', '25', 'O destinatário');
        $dizer('DATA', '354', 'O envio');
        $dizer(preg_replace('/^\./m', '..', $mensagem) . "\r\n.", '250', 'O texto');
        fwrite($conexao, "QUIT\r\n");
    }
}
