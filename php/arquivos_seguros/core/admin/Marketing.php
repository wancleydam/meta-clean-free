<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Telas e ações de SEO, Google/Buscadores e AdSense no painel do superusuário. */
final class Marketing
{
    public static function seo(Audit $audit): string
    {
        $catalogo = SeoRuntime::catalogo();
        $overrides = Ajustes::seoOverrides($audit);
        $rota = (string) ($_GET['rota'] ?? '');

        if ($rota !== '' && isset($catalogo[$rota])) {
            $p = $catalogo[$rota];
            $m = $overrides[$rota] ?? ['titulo' => '', 'descricao' => '', 'oculta' => false];
            $titEfetivo = $m['titulo'] !== '' ? $m['titulo'] : $p['title'];
            $descEfetiva = $m['descricao'] !== '' ? $m['descricao'] : $p['description'];
            $site = Ajustes::siteUrl($audit) ?: 'https://seusite.com.br/';
            $host = (string) (parse_url($site, PHP_URL_HOST) ?: 'seusite.com.br');
            $trilha = $rota === '/' ? '' : ' › ' . str_replace('/', ' › ', trim($rota, '/'));

            $preview = '<section class="card amostra-google" data-amostra data-marca="' . Ui::e(Ajustes::texto('site.nome', $audit)) . '">'
                . '<span class="amostra-url">' . Ui::e($host . $trilha) . '</span>'
                . '<strong data-amostra-titulo>' . Ui::e(SeoRuntime::comMarca($titEfetivo)) . '</strong>'
                . '<p data-amostra-descricao>' . Ui::e($descEfetiva) . '</p></section>';

            $campos = '<input type="hidden" name="caminho" value="' . Ui::e($rota) . '">'
                . Ui::campo('Título no Google', 'titulo', $m['titulo'], [
                    'max' => 140,
                    'exemplo' => $p['title'],
                    'extra' => 'data-conta="' . SeoRuntime::TITULO_MAX . '" data-src-titulo',
                    'dica' => 'Em branco usa o padrão. Até ' . SeoRuntime::TITULO_MAX . ' caracteres aparecem inteiros.',
                ])
                . Ui::area('Descrição (meta description)', 'descricao', $m['descricao'], [
                    'max' => 240,
                    'linhas' => 3,
                    'exemplo' => $p['description'],
                    'extra' => 'data-conta="' . SeoRuntime::DESCRICAO_MAX . '" data-src-descricao',
                    'dica' => 'Ideal entre 80 e ' . SeoRuntime::DESCRICAO_MAX . ' caracteres.',
                ])
                . Ui::chave('Tirar esta página das buscas (noindex)', 'oculta', (bool) $m['oculta'], 'Remove do sitemap.xml e impede serviços Google nesta página.')
                . '<div class="actions"><a class="btn" href="./?t=seo">Voltar para SEO</a><button class="primary">Salvar página</button></div>';

            return $preview . Ui::form('salvar_seo_pagina', $campos, 'card pilha', 'seo');
        }

        $totalVisiveis = 0;
        $linhas = '';
        foreach ($catalogo as $caminho => $p) {
            $m = $overrides[$caminho] ?? ['titulo' => '', 'descricao' => '', 'oculta' => false];
            $t = SeoRuntime::comMarca($m['titulo'] !== '' ? $m['titulo'] : $p['title']);
            $d = $m['descricao'] !== '' ? $m['descricao'] : $p['description'];
            $visivel = SeoRuntime::visivel($caminho);
            if ($visivel) {
                $totalVisiveis++;
            }
            $avisos = '';
            if (mb_strlen($t) > SeoRuntime::TITULO_MAX + 5) {
                $avisos .= Ui::selo('Título longo', 'aviso');
            }
            if (mb_strlen($d) < 60) {
                $avisos .= Ui::selo('Descrição curta', 'aviso');
            } elseif (mb_strlen($d) > SeoRuntime::DESCRICAO_MAX + 10) {
                $avisos .= Ui::selo('Descrição longa', 'aviso');
            }
            if (!$visivel) {
                $avisos .= Ui::selo('Fora da busca', 'neutro');
            }
            if ($avisos === '') {
                $avisos = Ui::selo('Certo', 'ok');
            }
            $linhas .= '<tr>'
                . '<td><a class="link" href="./?t=seo&rota=' . urlencode($caminho) . '"><strong>' . Ui::e($p['title']) . '</strong></a><small>' . Ui::e($caminho . ($p['category'] !== '' ? ' · ' . $p['category'] : '')) . '</small></td>'
                . '<td>' . Ui::e($t) . '<small>' . Ui::e(mb_strimwidth($d, 0, 115, '…')) . '</small></td>'
                . '<td>' . $avisos . '</td></tr>';
        }

        $global = Ui::form(
            'salvar_seo_geral',
            Ui::chave(
                'Mostrar o site nas buscas (indexação global)',
                'seo_visivel',
                Ajustes::sim('seo.visivel', $audit),
                'Desligado, todas as páginas enviam noindex e o sitemap.xml retorna 404.'
            ) . Ui::salvar(),
            'card pilha',
            'seo'
        );

        $arquivos = '<section class="card"><h2>Arquivos dinâmicos para buscadores</h2>'
            . '<p>Saem do painel a cada pedido. Se houver um arquivo antigo com o mesmo nome na pasta pública, apague.</p>'
            . '<ul class="lista-links">'
            . '<li><a class="link" href="../sitemap.xml" target="_blank" rel="noopener">sitemap.xml</a> — ' . Ui::plural($totalVisiveis, 'URL indexável', 'URLs indexáveis') . '</li>'
            . '<li><a class="link" href="../robots.txt" target="_blank" rel="noopener">robots.txt</a> — regras para buscadores e bots de anúncios (bloqueia /admin/, /api.php e /registro.php)</li>'
            . '<li><a class="link" href="../ads.txt" target="_blank" rel="noopener">ads.txt</a> — vendedores autorizados do AdSense e redes extras</li>'
            . '</ul></section>';

        $tabela = '<section class="card"><h2>Título e descrição por página (' . count($catalogo) . ' rotas)</h2>'
            . '<div class="scroll"><table><thead><tr><th>Página</th><th>Como aparece na busca</th><th>Situação</th></tr></thead><tbody>'
            . $linhas . '</tbody></table></div></section>';

        return $global . $arquivos . $tabela;
    }

    public static function salvarSeoGeral(Audit $audit, array $post): string
    {
        Ajustes::gravar($audit, ['seo.visivel' => !empty($post['seo_visivel'])]);
        $audit->record('painel', 'seo', 'ok', '/admin/');
        return 'Visibilidade do site salva.';
    }

    public static function salvarSeoPagina(Audit $audit, array $post): string
    {
        $caminho = trim((string) ($post['caminho'] ?? ''));
        $catalogo = SeoRuntime::catalogo();
        if (!isset($catalogo[$caminho])) {
            throw new DomainException('Rota desconhecida.');
        }
        $titulo = trim((string) preg_replace('/[\x00-\x1f\x7f]+/', ' ', (string) ($post['titulo'] ?? '')));
        $desc = trim((string) preg_replace('/[\x00-\x1f\x7f]+/', ' ', (string) ($post['descricao'] ?? '')));
        if (mb_strlen($titulo) > 140 || mb_strlen($desc) > 240) {
            throw new DomainException('Título (máx. 140) ou descrição (máx. 240) excedeu o limite.');
        }
        $oculta = !empty($post['oculta']) ? 1 : 0;
        $audit->sql(
            'INSERT INTO mcf_seo (caminho, titulo, descricao, oculta, atualizado_em) VALUES (?, ?, ?, ?, UTC_TIMESTAMP())
             ON DUPLICATE KEY UPDATE titulo = VALUES(titulo), descricao = VALUES(descricao), oculta = VALUES(oculta), atualizado_em = VALUES(atualizado_em)',
            [$caminho, $titulo, $desc, $oculta]
        );
        Ajustes::invalidar('seo');
        $audit->record('painel', 'seo', 'ok', '/admin/');
        $audit->history('seo.pagina', $caminho, $oculta ? 'Ocultada das buscas' : 'Metadados atualizados');
        return 'Página salva: ' . $caminho . '.';
    }

    public static function google(Audit $audit): string
    {
        $selo = static fn(string $k): string => Ajustes::texto($k, $audit) !== ''
            ? Ui::selo('Conectado', 'ok') : Ui::selo('Não configurado', 'neutro');
        $site = Ajustes::siteUrl($audit) ?: 'https://seusite.com.br/';

        $corpo = '<section class="card pilha"><h2>Google Search Console ' . $selo('google.verificacao') . '</h2>'
            . '<p>Acompanhe indexação, consultas de busca e saúde do sitemap.</p>'
            . '<ol class="passos"><li>Adicione <strong>' . Ui::e($site) . '</strong> no Search Console.</li>'
            . '<li>Escolha “Tag HTML” e cole abaixo apenas o código ou a tag <code>&lt;meta&gt;</code> inteira.</li>'
            . '<li>Salve e envie <code>sitemap.xml</code> em Sitemaps.</li></ol>'
            . Ui::campo('Código de verificação (google-site-verification)', 'google_verificacao', Ajustes::texto('google.verificacao', $audit), [
                'max' => 256,
                'exemplo' => 'Código ou tag <meta name="google-site-verification" ...>',
            ]) . '</section>'

            . '<section class="card pilha"><h2>Google Analytics 4 ' . $selo('google.medicao') . '</h2>'
            . '<p>Só é carregado depois que o visitante aceita estatísticas. A escolha dele vale por 180 dias.</p>'
            . Ui::campo('ID da métrica GA4', 'google_medicao', Ajustes::texto('google.medicao', $audit), [
                'max' => 30,
                'exemplo' => 'G-XXXXXXXXXX',
                'extra' => 'autocapitalize="characters" spellcheck="false"',
                'dica' => 'Formato G- seguido de letras maiúsculas e números.',
            ]) . '</section>'

            . '<section class="card pilha"><h2>Outros buscadores e redes</h2>'
            . Ui::campo('Bing Webmaster Tools (msvalidate.01)', 'bing_verificacao', Ajustes::texto('bing.verificacao', $audit), [
                'max' => 120,
                'dica' => 'Também alimenta buscas de assistentes e DuckDuckGo.',
            ])
            . Ui::campo('Verificação de domínio Meta (facebook-domain-verification)', 'meta_verificacao', Ajustes::texto('meta.verificacao', $audit), [
                'max' => 80,
                'dica' => 'Para validação de domínio no Gerenciador de Negócios da Meta.',
            ]) . '</section>' . Ui::salvar();

        return Ui::form('salvar_google', $corpo, 'pilha', 'google');
    }

    public static function salvarGoogle(Audit $audit, array $post): string
    {
        Ajustes::gravar($audit, [
            'google.verificacao' => (string) ($post['google_verificacao'] ?? ''),
            'google.medicao' => (string) ($post['google_medicao'] ?? ''),
            'bing.verificacao' => (string) ($post['bing_verificacao'] ?? ''),
            'meta.verificacao' => (string) ($post['meta_verificacao'] ?? ''),
        ]);
        $audit->record('painel', 'google', 'ok', '/admin/');
        return 'Códigos salvos.';
    }

    public static function adsense(Audit $audit): string
    {
        $itens = Prontidao::itens($audit);
        $resumo = Prontidao::resumo($audit);
        $lista = '';
        foreach ($itens as $i) {
            $cls = $i['ok'] ? 'ok' : ($i['obrigatorio'] ? 'falta' : 'dica');
            $ico = $i['ok'] ? 'certo' : ($i['obrigatorio'] ? 'fechar' : 'info');
            $lista .= '<li class="' . $cls . '">' . Ui::icone($ico)
                . '<div><strong>' . Ui::e($i['titulo']) . ($i['obrigatorio'] ? '' : ' <small>recomendado</small>') . '</strong>'
                . '<p>' . Ui::e($i['texto']) . '</p></div>'
                . ($i['ok'] ? '' : '<a class="btn" href="' . Ui::e($i['ir']) . '">Resolver</a>') . '</li>';
        }

        $prontHtml = '<section class="card"><h2>'
            . ($resumo['faltam'] === 0 ? 'Pronto para análise do AdSense' : Ui::plural($resumo['faltam'], 'item obrigatório pendente', 'itens obrigatórios pendentes'))
            . '</h2><ul class="conferir">' . $lista . '</ul></section>';

        $fase = Ajustes::texto('adsense.fase', $audit);
        $formCorpo = '<h2 id="ajustes-adsense">Configuração do AdSense</h2>'
            . Ui::campo('ID de editor (ca-pub)', 'adsense_cliente', Ajustes::texto('adsense.cliente', $audit), [
                'max' => 30,
                'exemplo' => 'ca-pub-0000000000000000',
                'extra' => 'spellcheck="false"',
            ])
            . Ui::escolhas('Situação da conta', 'adsense_fase', [
                'desligado' => ['Desligado', 'Nada do AdSense aparece no site.'],
                'analise' => ['Em análise', 'Publica a identificação da conta e o ads.txt, sem anúncios. Use para pedir a aprovação.'],
                'aprovado' => ['Aprovada', 'Mostra anúncios nas posições abaixo. Escolha só depois da resposta do Google.'],
            ], $fase)
            . Ui::escolhas('Onde pode aparecer', 'adsense_onde', [
                'guias' => ['Só nos guias revisados e no índice', 'Recomendado. Mantém os anúncios longe dos botões da ferramenta.'],
                'guias_inicio' => ['Guias, índice, início e páginas da ferramenta', 'Confira o visual: anúncio perto do botão de baixar gera clique acidental e pode suspender a conta.'],
            ], Ajustes::texto('adsense.onde', $audit))
            . Ui::escolhas('Formato de exibição', 'adsense_modo', [
                'blocos' => ['Blocos fixos responsivos', 'Controle exato das posições (meio do guia, fim do guia, índice).'],
                'automatico' => ['Anúncios automáticos', 'O Google posiciona os blocos conforme configurado no painel AdSense.'],
            ], Ajustes::texto('adsense.modo', $audit))
            . '<div class="pair-3">'
            . Ui::campo('Slot: meio do guia', 'adsense_meio', Ajustes::texto('adsense.meio', $audit), ['max' => 14, 'exemplo' => '1234567890'])
            . Ui::campo('Slot: fim do guia', 'adsense_fim', Ajustes::texto('adsense.fim', $audit), ['max' => 14, 'exemplo' => '1234567890'])
            . Ui::campo('Slot: índice /guias/', 'adsense_lista', Ajustes::texto('adsense.lista', $audit), ['max' => 14, 'exemplo' => '1234567890'])
            . '</div>'
            . Ui::area('Linhas adicionais do ads.txt (outras redes)', 'adsense_linhas', Ajustes::texto('adsense.linhas', $audit), [
                'linhas' => 3,
                'max' => 4000,
                'dica' => 'Uma por linha. A linha do Google é adicionada automaticamente.',
                'extra' => 'spellcheck="false"',
            ])
            . Ui::chave('Configurei "Privacidade e mensagens" na conta do AdSense', 'adsense_consentimento_ok', Ajustes::sim('adsense.consentimento_ok', $audit), 'Para visitantes da Europa, Reino Unido e Suíça, o Google exige uma mensagem de consentimento certificada. A do próprio AdSense é gratuita e aparece sozinha quando ativada.')
            . Ui::salvar();

        $adsTxt = SeoRuntime::adsTxt();
        $previewAds = '<section class="card"><h2>Prévia do ads.txt</h2>'
            . '<pre data-copy-target>' . Ui::e($adsTxt !== '' ? $adsTxt : '(desligado — nenhum vendedor ativo)') . '</pre>'
            . '<p><a class="link" href="../ads.txt" target="_blank" rel="noopener">Abrir /ads.txt publicado</a></p></section>';

        $regras = '<section class="card"><h2>Proteções automáticas</h2><ul class="lista-links">'
            . '<li>Um guia só recebe anúncios se estiver aprovado em <a class="link" href="./?t=revisao">Revisão dos guias</a>. Se o texto mudar, a aprovação cai.</li>'
            . '<li>Páginas legais, de contato e fora da busca nunca carregam o AdSense.</li>'
            . '<li>Nada do Google é pedido antes da resposta do visitante. Quem recusa vê anúncios sem personalização.</li>'
            . '<li>A política de privacidade do site muda sozinha conforme o que está ligado aqui.</li></ul></section>';

        return $prontHtml . Ui::form('salvar_adsense', $formCorpo, 'card pilha', 'adsense') . $previewAds . $regras;
    }

    public static function salvarAdsense(Audit $audit, array $post): string
    {
        $fase = (string) ($post['adsense_fase'] ?? 'desligado');
        $cliente = trim((string) ($post['adsense_cliente'] ?? ''));
        $modo = (string) ($post['adsense_modo'] ?? 'blocos');
        $consentOk = !empty($post['adsense_consentimento_ok']);
        $meio = trim((string) ($post['adsense_meio'] ?? ''));
        $fim = trim((string) ($post['adsense_fim'] ?? ''));
        $lista = trim((string) ($post['adsense_lista'] ?? ''));

        if ($fase !== 'desligado' && $cliente === '') {
            throw new DomainException('Informe o ID de editor (ca-pub-...) antes de ligar o AdSense.');
        }
        if ($fase === 'aprovado') {
            if (!$consentOk || !Ajustes::sim('seo.visivel', $audit)) {
                throw new DomainException('Para ativar o modo Aprovado, mantenha o site indexável e confirme a revisão de consentimento.');
            }
            if ($modo === 'blocos' && $meio === '' && $fim === '' && $lista === '') {
                throw new DomainException('No modo Blocos fixos, informe ao menos um número de slot.');
            }
        }
        Ajustes::gravar($audit, [
            'adsense.fase' => $fase,
            'adsense.cliente' => $cliente,
            'adsense.onde' => (string) ($post['adsense_onde'] ?? 'guias'),
            'adsense.modo' => $modo,
            'adsense.meio' => $meio,
            'adsense.fim' => $fim,
            'adsense.lista' => $lista,
            'adsense.linhas' => (string) ($post['adsense_linhas'] ?? ''),
            'adsense.consentimento_ok' => $consentOk,
        ]);
        $audit->record('painel', 'adsense', 'ok', '/admin/');
        return 'AdSense salvo.';
    }
}
