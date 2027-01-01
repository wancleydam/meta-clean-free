<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Moldura do painel do superusuário: menu lateral por grupos, barra mobile e diálogos. */
final class Moldura
{
    public const MENU = [
        'Operação' => [
            'inicio' => ['Visão geral', 'inicio'],
            'relatorio' => ['Atividade', 'relatorio'],
            'contato' => ['Mensagens', 'carta'],
        ],
        'Marketing' => [
            'seo' => ['Buscadores', 'busca'],
            'google' => ['Google e verificações', 'google'],
            'adsense' => ['AdSense', 'adsense'],
            'utm' => ['Links de campanha', 'utm'],
        ],
        'Conteúdo' => [
            'revisao' => ['Revisão dos guias', 'livro'],
            'temas' => ['Aparência', 'paleta'],
            'criador' => ['Assinatura', 'codigo'],
        ],
        'Sistema' => [
            'config' => ['Configurações', 'engrenagem'],
            'smtp' => ['E-mail', 'carta'],
            'copias' => ['Backups', 'copia'],
            'diagnostico' => ['Diagnóstico', 'pulso'],
        ],
    ];

    public static function render(
        string $tela,
        string $titulo,
        string $corpo,
        string $email,
        string $note,
        string $error,
        string $nonce,
        array $badges = [],
        string $sub = '',
        string $acoes = '',
        bool $estreita = false
    ): string {
        $nav = '';
        foreach (self::MENU as $grupo => $itens) {
            $nav .= '<div class="nav-grupo"><h2>' . Ui::e($grupo) . '</h2>';
            foreach ($itens as $id => [$rotulo, $ico]) {
                $href = $id === 'inicio' ? './' : './?t=' . $id;
                $badge = ($badges[$id] ?? 0) > 0 ? '<b>' . min(99, (int) $badges[$id]) . '</b>' : '';
                $nav .= '<a href="' . $href . '"' . ($tela === $id ? ' aria-current="page"' : '') . '>'
                    . Ui::icone($ico) . '<span>' . Ui::e($rotulo) . '</span>' . $badge . '</a>';
            }
            $nav .= '</div>';
        }
        $inicial = mb_strtoupper(mb_substr($email !== '' ? $email : 'A', 0, 1));
        $topo = '<div class="tela-topo"><div><h1>' . Ui::e($titulo) . '</h1>'
            . ($sub !== '' ? '<p>' . Ui::e($sub) . '</p>' : '') . '</div>'
            . ($acoes !== '' ? '<div class="actions">' . $acoes . '</div>' : '') . '</div>';

        return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            . '<meta name="robots" content="noindex, nofollow"><title>' . Ui::e($titulo) . ' · Meta Clean Free</title>'
            . '<link rel="icon" href="../mark.svg"><link rel="stylesheet" href="./painel.css?v=' . SeoRuntime::versao() . '">'
            . '<script src="./painel.js?v=' . SeoRuntime::versao() . '" defer nonce="' . Ui::e($nonce) . '"></script></head>'
            . '<body class="painel-app' . ($estreita ? ' estreita' : '') . '">'
            . '<aside class="lateral" id="lateral">'
            . '<div class="lateral-topo"><a class="brand" href="./"><img src="../mark.svg" width="32" height="32" alt="">Meta Clean <b>Free</b></a>'
            . '<a class="btn-ico" href="../" target="_blank" rel="noopener" title="Abrir o site" aria-label="Abrir o site">' . Ui::icone('externo') . '</a></div>'
            . '<p class="relogio"><span>Brasília</span><time data-relogio="' . (int) (1000 * microtime(true)) . '">' . date('d/m/Y H:i:s') . '</time></p>'
            . '<nav aria-label="Painel">' . $nav . '</nav>'
            . '<div class="conta-rodape"><a href="./?t=conta"' . ($tela === 'conta' ? ' aria-current="page"' : '') . '><i>' . Ui::e($inicial) . '</i>'
            . '<span><strong>Minha conta</strong><small>' . Ui::e($email) . '</small></span></a>'
            . Ui::form('sair', '<button class="btn-ico" title="Sair" aria-label="Sair">' . Ui::icone('sair') . '</button>', '')
            . '</div></aside>'
            . '<button type="button" class="lateral-fundo" data-lateral aria-label="Fechar menu"></button>'
            . '<header class="barra-mobile"><a class="brand" href="./"><img src="../mark.svg" width="28" height="28" alt="">Meta Clean <b>Free</b></a>'
            . '<button type="button" class="btn" data-lateral aria-controls="lateral" aria-expanded="false">' . Ui::icone('menu') . ' Menu</button></header>'
            . '<main class="conteudo" id="conteudo">'
            . ($note !== '' ? '<p role="status">' . Ui::e($note) . '</p>' : '')
            . ($error !== '' ? '<p role="alert">' . Ui::e($error) . '</p>' : '')
            . $topo . $corpo
            . '<footer class="rodape-app">Meta Clean Free · ' . Audit::VERSION . '</footer></main>'
            . '<nav class="barra-baixo" aria-label="Atalhos">'
            . '<a href="./"' . ($tela === 'inicio' ? ' aria-current="page"' : '') . '>' . Ui::icone('inicio') . '<span>Início</span></a>'
            . '<a href="./?t=seo"' . ($tela === 'seo' ? ' aria-current="page"' : '') . '>' . Ui::icone('busca') . '<span>Buscas</span></a>'
            . '<a href="./?t=adsense"' . ($tela === 'adsense' ? ' aria-current="page"' : '') . '>' . Ui::icone('adsense') . '<span>AdSense</span></a>'
            . '<a href="./?t=copias"' . ($tela === 'copias' ? ' aria-current="page"' : '') . '>' . Ui::icone('copia') . '<span>Backups</span></a>'
            . '<button type="button" data-lateral>' . Ui::icone('menu') . '<span>Mais</span></button>'
            . '</nav>'
            . '<dialog class="dialogo" data-dialogo><form method="dialog"><p data-pergunta></p>'
            . '<div class="actions"><button class="btn" value="nao">Cancelar</button><button class="primary perigo" value="sim">Confirmar</button></div></form></dialog>'
            . '</body></html>';
    }
}
