<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Telas de quem ainda não entrou: acesso, recuperação e aviso de sistema não instalado. */
final class Tela
{
    public static function render(string $qual, string $aviso, string $erro): string
    {
        [$titulo, $corpo] = match ($qual) {
            'recuperar' => self::recuperar(),
            'ausente' => ['Painel não instalado', '<p>Abra <strong>install.php</strong> no endereço do site para criar o banco e a conta. Se o instalador já foi apagado, envie de novo o arquivo que veio no pacote.</p>'],
            default => ['Entrar no painel', Ui::form(
                'login',
                Ui::campo('E-mail', 'email', '', ['tipo' => 'email', 'max' => 190, 'obrigatorio' => true, 'extra' => 'autocomplete="username"'])
                . Ui::campo('Senha', 'senha', '', ['tipo' => 'password', 'max' => Setup::SENHA_MAX, 'obrigatorio' => true, 'extra' => 'autocomplete="current-password"'])
                . '<button class="primary">Entrar</button>',
                'pilha'
            ) . '<p><a class="link" href="./?recuperar=1">Esqueci minha senha</a></p>'],
        };
        return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            . '<meta name="robots" content="noindex, nofollow"><title>' . Ui::e($titulo) . ' · Meta Clean Free</title><link rel="icon" href="../mark.svg">'
            . '<link rel="stylesheet" href="./painel.css?v=' . SeoRuntime::versao() . '"></head><body class="entrada"><main>'
            . '<a class="brand" href="../"><img src="../mark.svg" width="34" height="34" alt="">Meta Clean <b>Free</b></a>'
            . ($aviso !== '' ? '<p role="status">' . Ui::e($aviso) . '</p>' : '') . ($erro !== '' ? '<p role="alert">' . Ui::e($erro) . '</p>' : '')
            . '<section class="card pilha"><h1>' . Ui::e($titulo) . '</h1>' . $corpo . '</section></main></body></html>';
    }

    private static function recuperar(): array
    {
        $codigo = $_SESSION['codigo'] ??= bin2hex(random_bytes(20));
        return ['Recuperar acesso', '<p>Prove que a hospedagem é sua criando um arquivo na pasta privada. Ele vale por 30 minutos.</p>'
            . '<ol class="passos"><li>No gerenciador de arquivos da hospedagem, abra <code>arquivos_seguros</code>.</li>'
            . '<li>Crie <code>mcf-recuperar.txt</code> com este código dentro:<pre>' . Ui::e($codigo) . '</pre></li>'
            . '<li>Defina o novo acesso abaixo. O arquivo é apagado sozinho.</li></ol>'
            . Ui::form('recuperar', self::credenciais('') . '<button class="primary">Salvar novo acesso</button>', 'pilha')
            . '<p><a class="link" href="./">Voltar</a></p>'];
    }

    public static function credenciais(string $email): string
    {
        $senha = ['tipo' => 'password', 'max' => Setup::SENHA_MAX, 'obrigatorio' => true, 'extra' => 'minlength="' . Setup::SENHA_MIN . '" autocomplete="new-password"'];
        return Ui::campo('E-mail', 'email', $email, ['tipo' => 'email', 'max' => 190, 'obrigatorio' => true, 'extra' => 'autocomplete="username"'])
            . Ui::campo('Nova senha', 'senha', '', $senha + ['dica' => 'Pelo menos ' . Setup::SENHA_MIN . ' caracteres.'])
            . Ui::campo('Repita a nova senha', 'confirmar', '', $senha);
    }
}
