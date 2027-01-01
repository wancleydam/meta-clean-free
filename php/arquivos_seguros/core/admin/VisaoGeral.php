<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Visão geral do superusuário: pendências automáticas ("Para fazer"), KPIs de 30 dias e histórico. */
final class VisaoGeral
{
    public static function badges(Audit $audit): array
    {
        $pront = Prontidao::resumo($audit);
        $pendentes = Revisao::pendentes($audit);
        return [
            'contato' => TelaContato::novas($audit),
            'revisao' => $pendentes,
            'adsense' => $pront['faltam'],
            'copias' => Copia::guardouChave() ? 0 : 1,
        ];
    }

    public static function render(Audit $audit): string
    {
        $pendencias = self::pendencias($audit);

        $sum = $audit->sql(
            "SELECT COUNT(*) AS total,
                SUM(grupo='pagina') AS visitas,
                COUNT(DISTINCT IF(grupo='pagina', visitante, NULL)) AS pessoas,
                SUM(grupo='motor' AND acao IN ('envio','limpeza') AND resultado='ok') AS limpas,
                SUM(acao='download') AS downloads,
                SUM(resultado IN ('erro','negado','limite')) AS erros
             FROM mcf_eventos WHERE momento >= UTC_TIMESTAMP(3) - INTERVAL 30 DAY"
        )->fetch() ?: ['total' => 0, 'visitas' => 0, 'pessoas' => 0, 'limpas' => 0, 'downloads' => 0, 'erros' => 0];

        $dias = Hora::porDia($audit->sql(
            'SELECT ' . Hora::POR_HORA . ' AS hora, COUNT(*) FROM mcf_eventos WHERE momento >= ? GROUP BY hora',
            [Hora::utc(new DateTimeImmutable('today -13 days'))]
        )->fetchAll(PDO::FETCH_KEY_PAIR));

        $paginas = $audit->sql(
            "SELECT pagina, COUNT(*) AS total FROM mcf_eventos
             WHERE momento >= UTC_TIMESTAMP(3) - INTERVAL 30 DAY AND grupo='pagina'
             GROUP BY pagina ORDER BY total DESC, pagina LIMIT 6"
        )->fetchAll(PDO::FETCH_KEY_PAIR);

        $fusos = $audit->sql(
            "SELECT fuso, COUNT(DISTINCT visitante) AS total FROM mcf_eventos
             WHERE momento >= UTC_TIMESTAMP(3) - INTERVAL 30 DAY AND grupo='pagina' AND dispositivo <> 'Robô'
             GROUP BY fuso ORDER BY total DESC, fuso LIMIT 6"
        )->fetchAll(PDO::FETCH_KEY_PAIR);

        try {
            $hist = $audit->sql('SELECT momento, acao, alvo, detalhe, ip FROM mcf_historico ORDER BY id DESC LIMIT 10')->fetchAll();
        } catch (Throwable) {
            $hist = [];
        }

        $stats = '<div class="stats">';
        foreach ([
            ['Acessos (30d)', Ui::num($sum['visitas']), Ui::num($sum['pessoas']) . ' navegadores distintos'],
            ['Limpezas concluídas', Ui::num($sum['limpas']), Ui::num($sum['downloads']) . ' downloads registrados'],
            ['Ocorrências', Ui::num($sum['erros']), 'Erros, recusas e limites em 30 dias'],
            ['AdSense', ['desligado' => 'Desligado', 'analise' => 'Em análise', 'aprovado' => 'Aprovado'][Ajustes::texto('adsense.fase', $audit)] ?? 'Desligado',
                Ajustes::texto('adsense.cliente', $audit) !== '' ? Ajustes::texto('adsense.cliente', $audit) : 'Sem ca-pub'],
        ] as [$rotulo, $val, $cap]) {
            $stats .= '<div class="card stat"><span>' . Ui::e($rotulo) . '</span><b>' . Ui::e($val) . '</b><small>' . Ui::e($cap) . '</small></div>';
        }
        $stats .= '</div>';

        $grafico = '<section class="card"><h2>Atividade nos últimos 14 dias</h2>'
            . ($dias ? Ui::barras($dias) : '<p>Sem atividade registrada nos últimos 14 dias.</p>') . '</section>';
        $listas = '<div class="pair">'
            . Ui::ranking('Páginas mais acessadas (30d)', $paginas, 'Nenhuma visita registrada no período.')
            . Ui::ranking('Fuso dos visitantes (30d)', Hora::nomear($fusos), 'Nenhuma visita registrada no período.') . '</div>';

        $hHist = '<section class="card"><h2>Últimas mudanças no painel</h2>';
        if ($hist) {
            $hHist .= '<div class="scroll"><table><thead><tr><th>Quando (Brasília)</th><th>Ação</th><th>Alvo</th><th>Detalhe</th></tr></thead><tbody>';
            foreach ($hist as $row) {
                $hHist .= '<tr><td><time>' . Hora::mostrar($row['momento']) . '</time></td><td>' . Ui::e($row['acao']) . '</td><td><code>' . Ui::e($row['alvo']) . '</code></td><td>' . Ui::e($row['detalhe']) . '</td></tr>';
            }
            $hHist .= '</tbody></table></div>';
        } else {
            $hHist .= '<p>Nenhuma alteração administrativa registrada ainda.</p>';
        }
        $hHist .= '</section>';

        return $pendencias . $stats . $grafico . $listas . $hHist;
    }

    private static function pendencias(Audit $audit): string
    {
        $itens = [];
        if (Ajustes::texto('site.url', $audit) === '') {
            $itens[] = ['engrenagem', 'Defina o endereço oficial do site. Ele é usado nos buscadores e no sitemap.', './?t=config', 'Configurar'];
        }
        if (Ajustes::texto('site.responsavel', $audit) === '' || Ajustes::texto('site.email', $audit) === '') {
            $itens[] = ['engrenagem', 'Informe quem responde pelo site e um e-mail público. Aparecem nas páginas de privacidade.', './?t=config', 'Preencher'];
        }
        $pendentes = Revisao::pendentes($audit);
        if ($pendentes > 0) {
            $itens[] = ['livro', Ui::plural($pendentes, 'guia aguarda', 'guias aguardam') . ' a sua leitura antes de poder exibir anúncios.', './?t=revisao', 'Revisar'];
        }
        $pront = Prontidao::resumo($audit);
        if ($pront['faltam'] > 0) {
            $itens[] = ['adsense', 'AdSense: ' . Ui::plural($pront['faltam'], 'item obrigatório pendente', 'itens obrigatórios pendentes') . ' no checklist de prontidão.', './?t=adsense', 'Conferir'];
        }
        if (!Copia::guardouChave()) {
            $itens[] = ['copia', 'Guarde a chave dos backups fora do servidor. Sem ela, nenhum backup pode ser aberto.', './?t=copias', 'Abrir backups'];
        }
        if (!$itens) {
            return '';
        }
        $lis = '';
        foreach ($itens as [$ico, $texto, $href, $btn]) {
            $lis .= '<li>' . Ui::icone($ico) . '<span>' . Ui::e($texto) . '</span><a class="btn" href="' . Ui::e($href) . '">' . Ui::e($btn) . '</a></li>';
        }
        return '<section class="card pendencias"><h2>Para fazer</h2><ul>' . $lis . '</ul></section>';
    }
}
