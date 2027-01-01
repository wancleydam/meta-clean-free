<?php
/*
 * Meta Clean Free v1.0.0
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
declare(strict_types=1);

/** Tema de cores do site e enfeites de datas comemorativas. */
final class Temas
{
    /** tema => [rótulo, fundo, fundo2, texto, botão, texto do botão, forma, estilo] */
    public const BASE = [
        'padrao'  => ['Meta Clean Free', '#f5f9ff', '#fcfdff', '#12213e', '#225ee8', '#ffffff', 'suave', 'cheio'],
        'claro'   => ['Claro',           '#ffffff', '',        '#0b1437', '#0a3ef0', '#ffffff', 'suave', 'cheio'],
        'nevoa'   => ['Névoa',           '#dfe9ff', '#ffffff', '#0b1437', '#ffffff', '#0b1437', 'suave', 'sombra'],
        'noite'   => ['Noite',           '#0b1437', '#1a2a66', '#ffffff', '#ffffff', '#0b1437', 'redondo', 'cheio'],
        'marca'   => ['Marca',           '#0134f2', '#0a5fd9', '#ffffff', '#ffffff', '#0129ca', 'redondo', 'cheio'],
        'menta'   => ['Menta',           '#e6fbf2', '',        '#06382a', '#0a7d58', '#ffffff', 'suave', 'cheio'],
        'areia'   => ['Areia',           '#f7f0e4', '',        '#3a2a14', '#3a2a14', '#fff8ec', 'reto', 'cheio'],
        'rosa'    => ['Rosa',            '#ffe9f0', '#fff7f9', '#5b0f2c', '#c2185b', '#ffffff', 'redondo', 'cheio'],
        'grafite' => ['Grafite',         '#1e2126', '',        '#f4f5f7', '#f4f5f7', '#1e2126', 'reto', 'contorno'],
    ];
    public const FORMAS = ['suave' => 'Suave', 'redondo' => 'Redonda', 'reto' => 'Reta'];
    public const ESTILOS = ['cheio' => 'Cheio', 'contorno' => 'Contorno', 'sombra' => 'Com sombra'];
    public const FONTES = ['inter' => 'Inter (padrão)', 'manrope' => 'Manrope', 'sistema' => 'Do aparelho', 'serifa' => 'Com serifa', 'mono' => 'Monoespaçada'];

    /** Pastas em public_html/temas/. "auto" calcula a data móvel do ano. */
    public const SAZONAIS = [
        'carnaval'    => ['nome' => 'Carnaval',          'inicio' => 'auto',  'fim' => 'auto',  'banner' => 'Proteja suas fotos de folia: tire o GPS antes de publicar.'],
        'maes'        => ['nome' => 'Dia das Mães',      'inicio' => 'auto',  'fim' => 'auto',  'banner' => 'Compartilhe lembranças em família sem expor onde vocês moram.'],
        'namorados'   => ['nome' => 'Dia dos Namorados', 'inicio' => '06-01', 'fim' => '06-12', 'banner' => 'Compartilhe momentos especiais sem expor localização nem aparelho.'],
        'saojoao'     => ['nome' => 'Festa de São João', 'inicio' => '06-13', 'fim' => '06-30', 'banner' => 'Mande as fotos do arraial sem mandar o endereço junto.'],
        'pais'        => ['nome' => 'Dia dos Pais',      'inicio' => 'auto',  'fim' => 'auto',  'banner' => 'Registre e compartilhe bons momentos com seus arquivos limpos.'],
        'halloween'   => ['nome' => 'Halloween',         'inicio' => '10-11', 'fim' => '10-31', 'banner' => 'Não deixe dados ocultos assombrarem suas fotos e documentos.'],
        'blackfriday' => ['nome' => 'Black Friday',      'inicio' => 'auto',  'fim' => 'auto',  'banner' => 'Vai anunciar um produto? Tire a localização das fotos primeiro.'],
        'natal'       => ['nome' => 'Natal',             'inicio' => '12-01', 'fim' => '12-31', 'banner' => 'Limpe as fotos de fim de ano antes de enviar.'],
        'aniversario' => ['nome' => 'Aniversário',       'inicio' => '01-01', 'fim' => '01-07', 'banner' => 'Mais um ano de privacidade simples e gratuita.'],
        'padrao'      => ['nome' => 'Fora de época',     'inicio' => '00-00', 'fim' => '00-00', 'banner' => 'Fotos, vídeos, PDFs e documentos limpos no seu navegador.'],
    ];

    // ---------- Calendário ----------
    public static function pascoa(int $ano): DateTimeImmutable
    {
        $a = $ano % 19; $b = intdiv($ano, 100); $c = $ano % 100;
        $d = intdiv($b, 4); $e = $b % 4; $f = intdiv($b + 8, 25);
        $g = intdiv($b - $f + 1, 3); $h = (19 * $a + $b - $d - $g + 15) % 30;
        $i = intdiv($c, 4); $k = $c % 4; $l = (32 + 2 * $e + 2 * $i - $h - $k) % 7;
        $m = intdiv($a + 11 * $h + 22 * $l, 451);
        $n = $h + $l - 7 * $m + 114;
        return new DateTimeImmutable(sprintf('%04d-%02d-%02d', $ano, intdiv($n, 31), $n % 31 + 1));
    }

    /** Início e fim (mm-dd) das datas que mudam a cada ano. */
    public static function janelaMovel(string $slug, int $ano): array
    {
        [$dia, $antes, $depois] = match ($slug) {
            'carnaval' => [self::pascoa($ano)->modify('-47 days'), 14, 1],
            'maes' => [new DateTimeImmutable("second sunday of may $ano"), 14, 0],
            'pais' => [new DateTimeImmutable("second sunday of august $ano"), 14, 0],
            'blackfriday' => [(new DateTimeImmutable("fourth thursday of november $ano"))->modify('+1 day'), 11, 3],
            default => throw new LogicException('Data móvel desconhecida.'),
        };
        return [$dia->modify("-$antes days")->format('m-d'), $dia->modify("+$depois days")->format('m-d')];
    }

    public static function naJanela(string $hoje, string $inicio, string $fim): bool
    {
        if ($inicio === '00-00' || $fim === '00-00') {
            return false;
        }
        return $inicio <= $fim ? $hoje >= $inicio && $hoje <= $fim : $hoje >= $inicio || $hoje <= $fim;
    }

    /** Datas e textos em vigor. O que o painel não definiu usa o padrão do ano. */
    public static function calendario(?Audit $audit = null, ?int $ano = null): array
    {
        $ano ??= (int) date('Y');
        $salvo = json_decode(Ajustes::texto('tema.calendario', $audit) ?: '[]', true, 8);
        $saida = [];
        foreach (self::SAZONAIS as $slug => $padrao) {
            $s = is_array($salvo[$slug] ?? null) ? $salvo[$slug] : [];
            [$inicio, $fim] = $padrao['inicio'] === 'auto' ? self::janelaMovel($slug, $ano) : [$padrao['inicio'], $padrao['fim']];
            $data = static fn(mixed $v, string $senao): string => is_string($v) && preg_match('/^\d{2}-\d{2}$/', $v) ? $v : $senao;
            $saida[$slug] = [
                'slug' => $slug,
                'nome' => $padrao['nome'],
                'ativo' => (bool) ($s['ativo'] ?? $slug !== 'padrao'),
                'inicio' => $data($s['inicio'] ?? null, $inicio),
                'fim' => $data($s['fim'] ?? null, $fim),
                'banner' => is_string($s['banner'] ?? null) && trim($s['banner']) !== '' ? mb_substr(trim($s['banner']), 0, 140) : $padrao['banner'],
            ];
        }
        return $saida;
    }

    /** O dia é o de Brasília: o enfeite vira à meia-noite daqui, não às 21h. */
    public static function ativo(?Audit $audit = null, ?DateTimeImmutable $agora = null): array
    {
        $base = Ajustes::texto('tema.base', $audit);
        [, $fundo, $fundo2, $texto, $botao, $botaoTexto, $forma, $estilo] = self::BASE[$base] ?? self::BASE['padrao'];
        $cor = static fn(string $chave): string => preg_match('/^#[0-9a-f]{6}$/i', Ajustes::texto($chave, $audit)) ? strtolower(Ajustes::texto($chave, $audit)) : '';
        if ($cor('tema.cor_fundo') !== '') {
            [$fundo, $fundo2] = [$cor('tema.cor_fundo'), ''];
        }
        if ($cor('tema.cor_destaque') !== '') {
            $botao = $cor('tema.cor_destaque');
        }
        $escolha = static fn(string $chave, array $opcoes, string $senao): string => isset($opcoes[Ajustes::texto($chave, $audit)]) ? Ajustes::texto($chave, $audit) : $senao;
        // Forma e estilo só mudam quando o painel sai do valor padrão; senão vale o do tema.
        $forma = Ajustes::texto('tema.forma', $audit) !== 'suave' ? $escolha('tema.forma', self::FORMAS, $forma) : $forma;
        $estilo = Ajustes::texto('tema.estilo', $audit) !== 'cheio' ? $escolha('tema.estilo', self::ESTILOS, $estilo) : $estilo;

        $sazonal = null;
        $forcar = Ajustes::texto('tema.sazonal_forcar', $audit);
        if ($forcar !== '' || Ajustes::sim('tema.sazonal_auto', $audit)) {
            $agora = ($agora ?? new DateTimeImmutable())->setTimezone(new DateTimeZone(Hora::BRASILIA));
            $calendario = self::calendario($audit, (int) $agora->format('Y'));
            $sazonal = $calendario[$forcar] ?? null;
            if (!$sazonal) {
                foreach ($calendario as $item) {
                    if ($item['ativo'] && ($item['slug'] === 'padrao' || self::naJanela($agora->format('m-d'), $item['inicio'], $item['fim']))) {
                        $sazonal = $item;
                        break;
                    }
                }
            }
        }
        return [
            'base' => isset(self::BASE[$base]) ? $base : 'padrao',
            'fundo' => $fundo, 'fundo2' => $fundo2, 'texto' => $texto, 'botao' => $botao, 'botao_texto' => $botaoTexto,
            'forma' => $forma, 'estilo' => $estilo, 'fonte' => $escolha('tema.fonte', self::FONTES, 'inter'),
            'animacoes' => Ajustes::sim('tema.animacoes', $audit),
            'faixa' => Ajustes::sim('tema.banner', $audit),
            'sazonal' => $sazonal,
        ];
    }

    // ---------- Cores ----------
    private static function rgb(string $hex): array
    {
        return array_map('hexdec', str_split(ltrim($hex, '#'), 2));
    }

    /** Mistura $a com uma parte de $b. */
    private static function mistura(string $a, string $b, float $parte): string
    {
        [$x, $y] = [self::rgb($a), self::rgb($b)];
        return vsprintf('#%02x%02x%02x', array_map(static fn(int $i): int => (int) round($x[$i] * (1 - $parte) + $y[$i] * $parte), [0, 1, 2]));
    }

    public static function luminancia(string $hex): float
    {
        [$r, $g, $b] = array_map(static fn(int $v): float => ($v /= 255) <= 0.03928 ? $v / 12.92 : (($v + 0.055) / 1.055) ** 2.4, self::rgb($hex));
        return 0.2126 * $r + 0.7152 * $g + 0.0722 * $b;
    }

    public static function contraste(string $a, string $b): float
    {
        [$x, $y] = [self::luminancia($a), self::luminancia($b)];
        return (max($x, $y) + 0.05) / (min($x, $y) + 0.05);
    }

    /** Devolve a cor se ela for legível sobre todos os fundos; senão, a alternativa mais legível. */
    public static function legivel(string $cor, array $fundos, array $alternativas = ['#ffffff', '#0b1437']): string
    {
        $menor = static fn(string $c): float => min(array_map(static fn(string $f): float => self::contraste($c, $f), array_filter($fundos)));
        if ($menor($cor) >= 4.5) {
            return $cor;
        }
        usort($alternativas, static fn(string $a, string $b): int => $menor($b) <=> $menor($a));
        return $alternativas[0];
    }

    /** Variáveis do tema. Vazio quando o site usa as cores padrão, que já estão em style.css. */
    public static function variaveis(array $t): string
    {
        $v = [];
        if ([$t['fundo'], $t['fundo2'], $t['texto'], $t['botao']] !== array_slice(self::BASE['padrao'], 1, 4)) {
            $fundos = [$t['fundo'], $t['fundo2']];
            $escuro = self::luminancia($t['fundo']) < 0.2;
            $texto = self::legivel($t['texto'], $fundos);
            $papel = $escuro ? self::mistura($t['fundo'], '#ffffff', 0.09) : '#ffffff';
            $suave = $escuro ? self::mistura($t['fundo'], '#ffffff', 0.16) : self::mistura($t['fundo'], '#ffffff', 0.35);
            $todos = [...$fundos, $papel, $suave];
            $v = [
                '--bg' => $t['fundo2'] === '' ? $t['fundo'] : 'linear-gradient(160deg,' . $t['fundo'] . ',' . $t['fundo2'] . ')',
                '--surface' => $papel,
                '--soft' => $suave,
                '--ink' => $texto,
                '--muted' => self::legivel(self::mistura($texto, $t['fundo'], 0.28), $todos, [$texto]),
                '--line' => self::mistura($papel, $texto, 0.16),
                '--link' => self::legivel($t['botao'], $todos, [$texto]),
                '--button' => $t['botao'],
                '--button-ink' => self::legivel($t['botao_texto'], [$t['botao']]),
            ];
            if ($escuro) {
                // A marca azul some em fundo escuro: ganha uma base branca.
                $v += ['--ok' => '#6fe0ba', '--error' => '#ffb3c0', '--mark' => '#fff', '--mark-pad' => '4px', 'color-scheme' => 'dark'];
            }
        }
        if ($t['estilo'] === 'contorno') {
            $v['--button-bg'] = 'transparent';
            $v['--button-ink'] = $v['--link'] ?? '#2058da';
        } elseif ($t['estilo'] === 'sombra') {
            $v['--button-shadow'] = '0 8px 20px rgb(11 20 55/.18)';
        }
        if ($t['forma'] !== 'suave') {
            $v['--radius'] = $t['forma'] === 'reto' ? '3px' : '99px';
        }
        if ($t['fonte'] !== 'inter') {
            $v['--font'] = $v['--heading'] = [
                'manrope' => 'Manrope,system-ui,sans-serif',
                'sistema' => 'system-ui,sans-serif',
                'serifa' => 'Georgia,"Times New Roman",serif',
                'mono' => 'ui-monospace,Consolas,monospace',
            ][$t['fonte']];
        }
        return $v ? ':root{' . implode(';', array_map(static fn(string $k, string $x): string => $k . ':' . $x, array_keys($v), $v)) . '}' : '';
    }

    // ---------- Enfeites ----------
    private static function descricao(string $slug): array
    {
        $d = json_decode((string) @file_get_contents(MCF_PUBLIC_DIR . '/temas/' . $slug . '/tema.json'), true, 16);
        return is_array($d) ? $d : [];
    }

    /** nome => endereço de cada imagem do tema. */
    private static function imagens(string $slug, string $root): array
    {
        $lista = [];
        foreach (glob(MCF_PUBLIC_DIR . '/temas/' . $slug . '/*.{webp,svg}', GLOB_BRACE) ?: [] as $arquivo) {
            $lista[pathinfo($arquivo, PATHINFO_FILENAME)] = $root . 'temas/' . $slug . '/' . basename($arquivo);
        }
        return $lista;
    }

    /** Figura pequena que representa o tema na faixa e no painel. */
    public static function figura(string $slug): string
    {
        return (self::descricao($slug)['figura'] ?? 'v1') . '.webp';
    }

    /** Folhas e script do tema. Efeitos animados só aparecem nas páginas da ferramenta. */
    public static function estilo(array $t, string $root, string $nonce, bool $faixa, bool $efeitos): string
    {
        $css = self::variaveis($t);
        $h = $css === '' ? '' : '<style nonce="' . $nonce . '">' . $css . '</style>';
        if ($t['sazonal'] === null || !$faixa || !$t['faixa']) {
            return $h;
        }
        $slug = $t['sazonal']['slug'];
        $v = '?v=' . SeoRuntime::versao();
        $h .= '<link rel="stylesheet" href="' . $root . 'campanha.css' . $v . '"><link rel="stylesheet" href="' . $root . 'temas/' . $slug . '/tema.css' . $v . '">';
        if (!$efeitos || !$t['animacoes']) {
            return $h;
        }
        $dados = json_encode(
            ['tema' => self::descricao($slug), 'imagens' => self::imagens($slug, $root)],
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_THROW_ON_ERROR
        );
        $varal = (self::descricao($slug)['varal']['tipo'] ?? 'nenhum') !== 'nenhum' ? ' data-varal' : '';
        return $h . '<script type="application/json" id="campanha-dados"' . $varal . '>' . $dados . '</script>'
            . '<script type="module" src="' . $root . 'campanha.js' . $v . '"></script>';
    }

    public static function faixa(array $t, string $root, bool $efeitos): string
    {
        if ($t['sazonal'] === null || !$t['faixa']) {
            return '';
        }
        $s = $t['sazonal'];
        return '<aside class="campanha" data-tema="' . $s['slug'] . '" aria-label="' . SeoRuntime::esc($s['nome']) . '">'
            . '<img src="' . $root . 'temas/' . $s['slug'] . '/' . SeoRuntime::esc(self::figura($s['slug'])) . '" alt="" width="34" height="34">'
            . '<span>' . SeoRuntime::esc($s['banner']) . '</span>'
            . ($efeitos && $t['animacoes'] ? '<button type="button" data-pausa aria-pressed="false">Pausar efeitos</button>' : '') . '</aside>';
    }

    /** Cenário do tema, só na página inicial. */
    public static function cartaz(array $t, string $root): string
    {
        if ($t['sazonal'] === null || !$t['faixa']) {
            return '';
        }
        $s = $t['sazonal'];
        $i = self::imagens($s['slug'], $root);
        if (!isset($i['cena'], $i['cena-m'], $i['fundo'])) {
            return '';
        }
        $titulo = SeoRuntime::esc((string) (self::descricao($s['slug'])['titulo'] ?? $s['nome']));
        return '<section class="cartaz" data-tema="' . $s['slug'] . '" aria-label="' . $titulo . '"><img class="cartaz-fundo" src="' . $i['fundo'] . '" alt="" width="1600" height="620" loading="lazy" decoding="async">'
            . '<div class="wrap cartaz-dentro"><div><h2>' . $titulo . '</h2><p>' . SeoRuntime::esc($s['banner']) . '</p></div>'
            . '<img src="' . $i['cena-m'] . '" srcset="' . $i['cena-m'] . ' 560w, ' . $i['cena'] . ' 960w" sizes="(min-width:900px) 420px, 80vw" alt="" width="960" height="708" loading="lazy" decoding="async"></div></section>';
    }
}
