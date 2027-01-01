<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Buscadores, Google, anúncios e textos que dependem do painel. Não consulta o banco por visita. */
final class SeoRuntime
{
    public const TITULO_MAX = 60;
    public const DESCRICAO_MAX = 160;
    public const COOKIE = 'mcf_privacidade';
    public const ASSUNTOS = ['Dúvida técnica', 'Sugestão', 'Erro na ferramenta', 'Correção de um guia', 'Privacidade e LGPD', 'Outro assunto'];

    private static ?array $catalogo = null;

    /** Todas as rotas públicas, geradas pelo build. */
    public static function catalogo(): array
    {
        return self::$catalogo ??= require __DIR__ . '/Catalogo.php';
    }

    public static function versao(): string
    {
        return require __DIR__ . '/versao.php';
    }

    public static function esc(string $s): string
    {
        return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    /** Acrescenta a marca só quando o título continua inteiro no resultado da busca. */
    public static function comMarca(string $titulo): string
    {
        $marca = Ajustes::texto('site.nome');
        $completo = $titulo . ' | ' . $marca;
        return mb_stripos($titulo, $marca) !== false || mb_strlen($completo) > self::TITULO_MAX + 5 ? $titulo : $completo;
    }

    public static function visivel(string $path): bool
    {
        return Ajustes::sim('seo.visivel') && !(Ajustes::seoOverrides()[$path]['oculta'] ?? false);
    }

    // ---------- Google ----------
    public static function adsenseLigado(): bool
    {
        return Ajustes::texto('adsense.fase') !== 'desligado' && Ajustes::texto('adsense.cliente') !== '';
    }

    public static function adsensePermitido(array $page): bool
    {
        if (
            Ajustes::texto('adsense.fase') !== 'aprovado' || Ajustes::texto('adsense.cliente') === ''
            || !Ajustes::sim('adsense.consentimento_ok') || !self::visivel($page['path'])
        ) {
            return false;
        }
        return match ($page['type']) {
            // Um guia alterado depois da aprovação perde os anúncios até ser revisado de novo.
            'artigo' => (Ajustes::revisoes()[$page['slug']]['digest'] ?? '') === $page['digest'],
            'lista' => true,
            'home', 'ferramenta' => Ajustes::texto('adsense.onde') === 'guias_inicio',
            default => false,
        };
    }

    public static function gaPermitido(array $page): bool
    {
        return Ajustes::texto('google.medicao') !== '' && !in_array($page['type'], ['legal', 'contato'], true) && self::visivel($page['path']);
    }

    // ---------- Cabeçalho ----------
    public static function head(array $page): string
    {
        $path = $page['path'];
        $site = Ajustes::siteUrl();
        $marca = Ajustes::texto('site.nome');
        $visivel = self::visivel($path);
        $troca = Ajustes::seoOverrides()[$path] ?? [];
        $titulo = ($troca['titulo'] ?? '') ?: $page['title'];
        $descricao = ($troca['descricao'] ?? '') ?: $page['description'];
        $artigo = $page['type'] === 'artigo';
        $url = $site === '' ? '' : $site . ltrim($path, '/');

        $h = '<title>' . self::esc(self::comMarca($titulo)) . '</title>';
        $nomes = [
            'description' => $descricao,
            'robots' => $visivel ? 'index, follow, max-image-preview:large, max-snippet:-1' : 'noindex, follow',
            'twitter:card' => $site !== '' ? 'summary_large_image' : 'summary',
        ];
        $og = ['og:title' => $titulo, 'og:description' => $descricao, 'og:site_name' => $marca, 'og:type' => $artigo ? 'article' : 'website', 'og:locale' => 'pt_BR'];
        if ($url !== '') {
            if ($visivel) {
                $h .= '<link rel="canonical" href="' . self::esc($url) . '">';
            }
            $og += ['og:url' => $url, 'og:image' => $site . 'compartilhar.png', 'og:image:width' => '1200', 'og:image:height' => '630',
                'og:image:alt' => $marca . ': remova metadados antes de compartilhar'];
        }
        if ($artigo) {
            $og += ['article:published_time' => Hora::iso($page['published']), 'article:modified_time' => Hora::iso($page['updated'])];
        }
        if ($path === '/') {
            foreach (['google.verificacao' => 'google-site-verification', 'bing.verificacao' => 'msvalidate.01', 'meta.verificacao' => 'facebook-domain-verification'] as $chave => $meta) {
                if (Ajustes::texto($chave) !== '') {
                    $nomes[$meta] = Ajustes::texto($chave);
                }
            }
        }
        if ($visivel && self::adsenseLigado()) {
            $nomes['google-adsense-account'] = Ajustes::texto('adsense.cliente');
        }
        foreach ($nomes as $nome => $valor) {
            $h .= '<meta name="' . $nome . '" content="' . self::esc($valor) . '">';
        }
        foreach ($og as $nome => $valor) {
            $h .= '<meta property="' . $nome . '" content="' . self::esc($valor) . '">';
        }
        return $visivel && $site !== '' ? $h . self::jsonLd($page, $titulo, $descricao, $site, $marca, $url) : $h;
    }

    private static function jsonLd(array $page, string $titulo, string $descricao, string $site, string $marca, string $url): string
    {
        $org = ['@id' => $site . '#org'];
        $nos = [
            ['@type' => 'Organization', '@id' => $site . '#org', 'name' => $marca, 'url' => $site,
                'logo' => ['@type' => 'ImageObject', 'url' => $site . 'icon-512.png', 'width' => 512, 'height' => 512]],
            ['@type' => 'WebSite', '@id' => $site . '#site', 'name' => $marca, 'url' => $site, 'inLanguage' => 'pt-BR', 'publisher' => $org],
        ];
        if ($page['path'] !== '/') {
            $trilha = [$site => 'Início'] + ($page['type'] === 'artigo' ? [$site . 'guias/' => 'Guias'] : []) + [$url => $titulo];
            $itens = [];
            foreach ($trilha as $endereco => $nome) {
                $itens[] = ['@type' => 'ListItem', 'position' => count($itens) + 1, 'name' => $nome, 'item' => $endereco];
            }
            $nos[] = ['@type' => 'BreadcrumbList', 'itemListElement' => $itens];
        }
        if (in_array($page['type'], ['home', 'ferramenta'], true)) {
            $nos[] = ['@type' => 'WebApplication', 'name' => $page['type'] === 'home' ? $marca : $titulo, 'url' => $url, 'description' => $descricao,
                'inLanguage' => 'pt-BR', 'operatingSystem' => 'Windows, macOS, Linux, Android, iOS', 'browserRequirements' => 'Requer JavaScript',
                'applicationCategory' => 'UtilitiesApplication', 'isAccessibleForFree' => true,
                'offers' => ['@type' => 'Offer', 'price' => '0', 'priceCurrency' => 'BRL'], 'publisher' => $org];
        } elseif ($page['type'] === 'artigo') {
            $nos[] = ['@type' => 'Article', 'headline' => $titulo, 'description' => $descricao, 'inLanguage' => 'pt-BR',
                'image' => $site . 'compartilhar.png', 'datePublished' => Hora::iso($page['published']), 'dateModified' => Hora::iso($page['updated']),
                'mainEntityOfPage' => $url, 'publisher' => $org,
                'author' => ['@type' => 'Organization', 'name' => 'Equipe ' . $marca, 'url' => $site . 'sobre/']];
        }
        return '<script type="application/ld+json">' . json_encode(
            ['@context' => 'https://schema.org', '@graph' => $nos],
            JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG
        ) . '</script>';
    }

    /**
     * Política de conteúdo. O AdSense muda de domínio com frequência e só funciona com a política
     * estrita baseada em nonce (support.google.com/adsense/answer/16283098). Nas demais páginas
     * vale uma lista fechada.
     */
    public static function csp(string $nonce, bool $ga, bool $anuncios): string
    {
        $fixo = "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'";
        if ($anuncios) {
            return "script-src 'nonce-$nonce' 'strict-dynamic' 'unsafe-eval' 'unsafe-inline' https: http:; $fixo";
        }
        $google = $ga ? ' https://*.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com' : '';
        return "default-src 'self'; script-src 'self' 'nonce-$nonce'" . ($ga ? ' https://*.googletagmanager.com' : '')
            . "; style-src 'self' 'nonce-$nonce'; img-src 'self' data:$google; connect-src 'self'$google; frame-src 'none'; $fixo";
    }

    public static function anuncio(string $posicao): string
    {
        $bloco = Ajustes::texto('adsense.' . $posicao);
        if (Ajustes::texto('adsense.modo') !== 'blocos' || $bloco === '') {
            return '';
        }
        return '<aside class="advert" hidden aria-label="Publicidade"><small>Publicidade</small>'
            . '<ins class="adsbygoogle" data-ad-client="' . self::esc(Ajustes::texto('adsense.cliente')) . '" data-ad-slot="' . self::esc($bloco)
            . '" data-ad-format="auto" data-full-width-responsive="true"></ins></aside>';
    }

    // ---------- Trechos das páginas ----------
    /** Barra de escolha. Aceitar e recusar têm o mesmo destaque; recusar mantém anúncios sem personalização. */
    public static function consentimento(string $root, string $ga, string $client): string
    {
        if ($ga === '' && $client === '') {
            return '';
        }
        $texto = match (true) {
            $ga !== '' && $client !== '' => 'Você decide se permite estatísticas de visita e anúncios personalizados do Google. Se recusar, os anúncios dos guias continuam, sem usar o seu perfil.',
            $ga !== '' => 'Você decide se permite estatísticas de visita do Google.',
            default => 'Você decide se permite anúncios personalizados do Google. Se recusar, os anúncios continuam, sem usar o seu perfil.',
        };
        return '<section id="consent" hidden aria-label="Privacidade" data-ga="' . self::esc($ga) . '" data-client="' . self::esc($client)
            . '" data-endpoint="' . $root . 'consentimento.php"><form><h2>Sua privacidade</h2><p>' . $texto
            . ' A limpeza de arquivos não muda. <a href="' . $root . 'cookies/">Saiba mais</a></p>'
            . '<details><summary>Escolher item por item</summary>'
            . ($ga !== '' ? '<label><input type="checkbox" name="stats"> Estatísticas de visita (Google Analytics)</label>' : '')
            . ($client !== '' ? '<label><input type="checkbox" name="ads"> Anúncios personalizados (Google AdSense)</label>' : '')
            . '<div class="choices"><button value="save">Salvar escolha</button></div></details>'
            . '<div class="choices"><button value="reject">Recusar</button><button value="accept">Aceitar</button></div></form></section>';
    }

    public static function credito(): string
    {
        if (!Ajustes::sim('criador.ativo')) {
            return '';
        }
        return '<a class="credit" href="' . self::esc(Ajustes::texto('criador.url')) . '" rel="noopener">' . self::esc(Ajustes::texto('criador.frase'))
            . ' <strong>' . self::esc(Ajustes::texto('criador.nome')) . '</strong><span class="sign' . (Ajustes::sim('criador.animacao') ? ' live' : '') . '" aria-hidden="true"></span></a>';
    }

    /** O texto acompanha o que está ligado no painel, para a política nunca ficar desatualizada. */
    public static function textoServicos(): string
    {
        $ga = Ajustes::texto('google.medicao') !== '';
        $anuncios = Ajustes::texto('adsense.fase') === 'aprovado' && Ajustes::texto('adsense.cliente') !== '';
        if (!$ga && !$anuncios) {
            return '<p>No momento o site não usa estatísticas nem publicidade do Google.</p>';
        }
        $h = '';
        if ($ga) {
            $h .= '<p><strong>Google Analytics.</strong> Só é carregado se você aceitar. Mede páginas visitadas, tipo de aparelho e origem da visita. Não recebe nome nem conteúdo de arquivos.</p>';
        }
        if ($anuncios) {
            $h .= '<p><strong>Google AdSense.</strong> Exibe anúncios nos guias' . (Ajustes::texto('adsense.onde') === 'guias_inicio' ? ' e nas páginas da ferramenta' : '')
                . '. Fornecedores, inclusive o Google, usam cookies para exibir anúncios com base em visitas anteriores a este e a outros sites. Se você recusar, os anúncios aparecem sem personalização, mas o Google ainda pode usar cookies para limitar repetição e evitar fraude.</p>'
                . '<p>Você pode desativar a publicidade personalizada nas <a href="https://myadcenter.google.com/" rel="noopener">configurações de anúncios do Google</a>.</p>';
        }
        return $h . '<p>Veja <a href="https://policies.google.com/technologies/partner-sites?hl=pt-BR" rel="noopener">como o Google usa dados de sites parceiros</a>.</p>';
    }

    public static function textoRegistro(): string
    {
        if (!is_file(Audit::configPath())) {
            return '<p>Nesta instalação o site não registra as visitas nem o uso da ferramenta.</p>';
        }
        return '<p>Para manter o serviço, corrigir erros e evitar abuso, o site registra: data e hora, endereço IP, fuso horário do aparelho, página, tipo de aparelho e, no uso da ferramenta, o formato do arquivo, a etapa, a duração e o resultado. Um código aleatório liga as etapas da mesma limpeza.</p>'
            . '<p>O cookie <code>mcf_visita</code> reconhece o mesmo navegador e guarda o fuso dele. Cookie e registros valem por até ' . Audit::DAYS . ' dias e depois são apagados. O nome e o conteúdo do arquivo não são registrados.</p>';
    }

    public static function textoResponsavel(): string
    {
        $nome = Ajustes::texto('site.responsavel');
        $email = Ajustes::texto('site.email');
        $link = Ajustes::texto('site.contato_url');
        if ($nome === '' && $email === '' && $link === '') {
            return '';
        }
        return '<p>' . ($nome !== '' ? 'Responsável pelo site: <strong>' . self::esc($nome) . '</strong>. ' : '')
            . ($email !== '' ? 'E-mail: <a href="mailto:' . self::esc($email) . '">' . self::esc($email) . '</a>. ' : '')
            . ($link !== '' ? '<a href="' . self::esc($link) . '" rel="noopener">Outro canal de contato</a>.' : '') . '</p>';
    }

    public static function formulario(): string
    {
        if (!Ajustes::sim('contato.ativo') || !is_file(Audit::configPath())) {
            return '<p>O formulário está desligado no momento.</p>';
        }
        $opcoes = implode('', array_map(static fn(string $a): string => '<option>' . $a . '</option>', self::ASSUNTOS));
        return '<form id="contact" class="form" method="post"><div class="trap" aria-hidden="true"><label>Site<input name="website" tabindex="-1" autocomplete="off"></label></div>'
            . '<div class="pair"><label>Seu nome<input name="name" minlength="2" maxlength="120" autocomplete="name" required></label>'
            . '<label>Seu e-mail<input name="email" type="email" maxlength="190" autocomplete="email" required></label></div>'
            . '<label>Assunto<select name="subject">' . $opcoes . '</select></label>'
            . '<label>Mensagem<textarea name="message" minlength="10" maxlength="4000" required></textarea></label>'
            . '<label class="check"><input name="consent" type="checkbox" value="1" required><span>Concordo com o uso do meu nome, e-mail e mensagem para receber uma resposta, conforme a <a href="../privacidade/">política de privacidade</a>.</span></label>'
            . '<div><button class="button">Enviar mensagem</button></div><p id="answer" role="status"></p></form>';
    }

    // ---------- Arquivos para buscadores ----------
    public static function sitemap(): string
    {
        $site = Ajustes::siteUrl();
        if ($site === '' || !Ajustes::sim('seo.visivel')) {
            return '';
        }
        $xml = '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
        foreach (self::catalogo() as $path => $page) {
            if (self::visivel($path)) {
                $xml .= '<url><loc>' . self::esc($site . ltrim($path, '/')) . '</loc>'
                    . ($page['updated'] !== '' ? '<lastmod>' . $page['updated'] . '</lastmod>' : '') . "</url>\n";
            }
        }
        return $xml . "</urlset>\n";
    }

    public static function robots(): string
    {
        $base = Audit::path();
        $fora = '';
        foreach (['admin/', 'api.php', 'registro.php', 'consentimento.php'] as $p) {
            $fora .= 'Disallow: ' . $base . $p . "\n";
        }
        $site = Ajustes::siteUrl();
        return "User-agent: *\n" . $fora
            . "\nUser-agent: Mediapartners-Google\nUser-agent: AdsBot-Google\n" . $fora
            . ($site !== '' && Ajustes::sim('seo.visivel') ? "\nSitemap: " . $site . "sitemap.xml\n" : '');
    }

    public static function adsTxt(): string
    {
        $linhas = self::adsenseLigado() ? ['google.com, ' . substr(Ajustes::texto('adsense.cliente'), 3) . ', DIRECT, f08c47fec0942fa0'] : [];
        foreach (preg_split('/\R/', Ajustes::texto('adsense.linhas')) ?: [] as $linha) {
            $linhas[] = trim($linha);
        }
        $linhas = array_unique(array_filter($linhas));
        return $linhas ? implode("\n", $linhas) . "\n" : '';
    }
}
